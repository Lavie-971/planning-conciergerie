-- Ensure accepting a public booking request never casts untrusted JSONB dates directly.
CREATE OR REPLACE FUNCTION public.decide_public_booking_request(
  p_request_id uuid,
  p_actor_user_id uuid,
  p_action text,
  p_decision_note text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_request public.public_booking_requests%rowtype;
  v_booking_id text;
BEGIN
  IF p_action NOT IN ('accept','reject') THEN
    RAISE EXCEPTION 'Décision invalide';
  END IF;

  SELECT * INTO v_request
  FROM public.public_booking_requests
  WHERE id = p_request_id AND owner_user_id = p_actor_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Demande introuvable ou accès non autorisé';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_request.owner_user_id::text || ':' || v_request.apartment_id, 0));

  IF v_request.status <> 'pending' THEN
    RAISE EXCEPTION 'Cette demande a déjà été traitée';
  END IF;

  IF v_request.expires_at <= now() THEN
    UPDATE public.public_booking_requests
       SET status = 'expired', updated_at = now()
     WHERE id = p_request_id;
    RETURN jsonb_build_object('ok', false, 'status', 'expired', 'message', 'Cette demande a expiré');
  END IF;

  IF p_action = 'reject' THEN
    UPDATE public.public_booking_requests
       SET status = 'rejected',
           decision_note = trim(coalesce(p_decision_note,'')),
           decided_at = now(),
           updated_at = now()
     WHERE id = p_request_id;
    RETURN jsonb_build_object('ok', true, 'status', 'rejected');
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.user_id = v_request.owner_user_id
      AND b.deleted = false
      AND b.data->>'apartmentId' = v_request.apartment_id
      AND b.data->>'status' IN ('indisponible','option','arrhes','paye')
      AND public.try_parse_iso_date(b.data->>'checkin') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkout') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkin') < v_request.checkout
      AND public.try_parse_iso_date(b.data->>'checkout') > v_request.checkin
  ) THEN
    RAISE EXCEPTION 'Les dates ont été prises depuis la demande. La réservation n’a pas été créée.';
  END IF;

  v_booking_id := gen_random_uuid()::text;

  INSERT INTO public.bookings (user_id, id, data, deleted, updated_at)
  VALUES (
    v_request.owner_user_id,
    v_booking_id,
    jsonb_build_object(
      'id', v_booking_id,
      'apartmentId', v_request.apartment_id,
      'client', v_request.guest_name,
      'phone', v_request.guest_phone,
      'checkin', v_request.checkin::text,
      'checkout', v_request.checkout::text,
      'adults', v_request.adults,
      'children', v_request.children,
      'babies', v_request.babies,
      'status', 'option',
      'source', 'direct',
      'publicRequestId', v_request.id::text,
      'notes', concat('Demande acceptée depuis le site ', v_request.site_slug,
                      '. E-mail : ', v_request.guest_email,
                      CASE WHEN v_request.message <> '' THEN '. Message : ' || v_request.message ELSE '' END),
      'total', null,
      'pricePerNight', null
    ),
    false,
    now()
  );

  UPDATE public.public_booking_requests
     SET status = 'accepted',
         booking_id = v_booking_id,
         decision_note = trim(coalesce(p_decision_note,'')),
         decided_at = now(),
         updated_at = now()
   WHERE id = p_request_id;

  RETURN jsonb_build_object('ok', true, 'status', 'accepted', 'booking_id', v_booking_id);
END;
$function$;
