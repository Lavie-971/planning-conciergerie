-- Do not disclose availability ranges for a manager account that has been paused.
CREATE OR REPLACE FUNCTION public.get_public_listing_availability(
  p_listing_id uuid,
  p_from date,
  p_to date
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_owner uuid;
  v_apartment text;
  v_site_enabled boolean;
  v_owner_approved boolean;
  v_ranges jsonb;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to <= p_from THEN
    RAISE EXCEPTION 'Période invalide';
  END IF;

  SELECT
    l.user_id,
    l.apartment_id,
    s.site_enabled,
    EXISTS (
      SELECT 1 FROM public.user_profiles p
      WHERE p.user_id = l.user_id AND p.status = 'approved'
    )
  INTO v_owner, v_apartment, v_site_enabled, v_owner_approved
  FROM public.public_listings l
  JOIN public.public_owner_sites s
    ON s.user_id = l.user_id AND s.site_slug = l.site_slug
  WHERE l.id = p_listing_id
    AND l.is_published = true;

  IF v_owner IS NULL
     OR v_site_enabled IS DISTINCT FROM true
     OR v_owner_approved IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Logement non disponible';
  END IF;

  SELECT coalesce(jsonb_agg(x.item), '[]'::jsonb)
    INTO v_ranges
  FROM (
    SELECT jsonb_build_object(
      'start', b.data->>'checkin',
      'end', b.data->>'checkout',
      'kind', 'booking'
    ) AS item
    FROM public.bookings b
    WHERE b.user_id = v_owner
      AND b.deleted = false
      AND b.data->>'apartmentId' = v_apartment
      AND b.data->>'status' IN ('indisponible','option','arrhes','paye')
      AND nullif(b.data->>'checkin','') IS NOT NULL
      AND nullif(b.data->>'checkout','') IS NOT NULL
      AND (b.data->>'checkin')::date < p_to
      AND (b.data->>'checkout')::date > p_from

    UNION ALL

    SELECT jsonb_build_object(
      'start', r.checkin::text,
      'end', r.checkout::text,
      'kind', 'request'
    ) AS item
    FROM public.public_booking_requests r
    WHERE r.owner_user_id = v_owner
      AND r.apartment_id = v_apartment
      AND r.status = 'pending'
      AND r.expires_at > now()
      AND r.checkin < p_to
      AND r.checkout > p_from
  ) x;

  RETURN jsonb_build_object('ranges', v_ranges);
END;
$function$;
