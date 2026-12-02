-- Limit guest-review submissions by a salted, one-way IP hash.
CREATE TABLE IF NOT EXISTS private.guest_review_rate_limits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_hash text NOT NULL CHECK (ip_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);
CREATE INDEX IF NOT EXISTS guest_review_rate_limits_ip_created_idx
  ON private.guest_review_rate_limits (ip_hash, created_at DESC);
ALTER TABLE private.guest_review_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.guest_review_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_guest_review_rate_limit(p_ip_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_recent integer;
  v_daily integer;
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Paramètre de limitation invalide';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_ip_hash, 753159)
  );

  DELETE FROM private.guest_review_rate_limits
  WHERE created_at < pg_catalog.now() - interval '24 hours';

  SELECT count(*) INTO v_recent
  FROM private.guest_review_rate_limits
  WHERE ip_hash = p_ip_hash
    AND created_at > pg_catalog.now() - interval '15 minutes';

  SELECT count(*) INTO v_daily
  FROM private.guest_review_rate_limits
  WHERE ip_hash = p_ip_hash
    AND created_at > pg_catalog.now() - interval '24 hours';

  IF v_recent >= 10 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', 900,
      'reason', 'short_window'
    );
  END IF;

  IF v_daily >= 30 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', 86400,
      'reason', 'daily_limit'
    );
  END IF;

  INSERT INTO private.guest_review_rate_limits (ip_hash) VALUES (p_ip_hash);

  RETURN pg_catalog.jsonb_build_object(
    'allowed', true,
    'remaining_15m', 9 - v_recent,
    'remaining_24h', 29 - v_daily
  );
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.consume_guest_review_rate_limit(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_guest_review_rate_limit(text) TO service_role;

-- The public wrapper is the only client entry point for the token-protected owner portal.
CREATE OR REPLACE FUNCTION public.owner_portal_get(target_token text, target_year integer DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT private.owner_portal_get(target_token, target_year);
$function$;
REVOKE EXECUTE ON FUNCTION private.owner_portal_get(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.owner_portal_get(text, integer) TO service_role;

-- Administrative helpers are never callable by anonymous visitors.
REVOKE EXECUTE ON FUNCTION private.admin_set_user_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.admin_set_user_status(uuid, text) TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;

-- Trigger-only and scheduled functions do not need client EXECUTE privileges.
REVOKE EXECUTE ON FUNCTION public.guard_owner_site_admin_fields() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.guard_public_booking_overlap() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_owner_site_self_activation() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.keep_project_active() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.keep_project_active() TO service_role;
