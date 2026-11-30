BEGIN;

CREATE OR REPLACE FUNCTION public.consume_voice_assistant_rate_limit_for_user(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := p_user_id;
  v_recent integer;
  v_daily integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Identifiant utilisateur requis';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 987654)
  );

  DELETE FROM private.voice_assistant_rate_limits
  WHERE user_id = v_user_id
    AND created_at < pg_catalog.now() - interval '24 hours';

  SELECT count(*) INTO v_recent
  FROM private.voice_assistant_rate_limits
  WHERE user_id = v_user_id
    AND created_at > pg_catalog.now() - interval '15 minutes';

  SELECT count(*) INTO v_daily
  FROM private.voice_assistant_rate_limits
  WHERE user_id = v_user_id
    AND created_at > pg_catalog.now() - interval '24 hours';

  IF v_recent >= 30 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'short_window',
      'retry_after_seconds', 900
    );
  END IF;

  IF v_daily >= 200 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'daily_limit',
      'retry_after_seconds', 86400
    );
  END IF;

  INSERT INTO private.voice_assistant_rate_limits (user_id)
  VALUES (v_user_id);

  RETURN pg_catalog.jsonb_build_object(
    'allowed', true,
    'remaining_15m', 29 - v_recent,
    'remaining_24h', 199 - v_daily
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_voice_assistant_rate_limit_for_user(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_voice_assistant_rate_limit_for_user(uuid)
  TO service_role;

COMMIT;
