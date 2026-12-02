-- Keep the rate-limit insertion when business validation rejects a public request.
-- The nested exception block rolls back only the attempted request creation.
CREATE OR REPLACE FUNCTION public.submit_public_booking_request(
  p_ip_hash text,
  p_listing_id uuid,
  p_guest_name text,
  p_guest_email text,
  p_guest_phone text,
  p_checkin date,
  p_checkout date,
  p_adults integer DEFAULT 1,
  p_children integer DEFAULT 0,
  p_babies integer DEFAULT 0,
  p_message text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_limit jsonb;
  v_result jsonb;
BEGIN
  v_limit := public.consume_public_booking_rate_limit(p_ip_hash, p_listing_id);
  IF coalesce((v_limit->>'allowed')::boolean, false) IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'rate_limited', true,
      'error', 'Trop de demandes ont été envoyées récemment. Réessaie un peu plus tard.',
      'retry_after_seconds', coalesce((v_limit->>'retry_after_seconds')::integer, 900)
    );
  END IF;

  BEGIN
    v_result := public.create_public_booking_request(
      p_listing_id, p_guest_name, p_guest_email, p_guest_phone,
      p_checkin, p_checkout, p_adults, p_children, p_babies, p_message
    );
    RETURN v_result;
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object('error', SQLERRM);
  END;
END;
$function$;
