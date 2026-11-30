BEGIN;

CREATE TABLE IF NOT EXISTS private.voice_assistant_rate_limits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS voice_assistant_rate_limits_user_created_idx
  ON private.voice_assistant_rate_limits (user_id, created_at);
CREATE INDEX IF NOT EXISTS voice_assistant_rate_limits_created_idx
  ON private.voice_assistant_rate_limits (created_at);

ALTER TABLE private.voice_assistant_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.voice_assistant_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_voice_assistant_rate_limit()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_recent integer;
  v_daily integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentification requise';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 987654)
  );

  DELETE FROM private.voice_assistant_rate_limits
  WHERE created_at < pg_catalog.now() - interval '24 hours';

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

REVOKE ALL ON FUNCTION public.consume_voice_assistant_rate_limit() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.consume_voice_assistant_rate_limit() TO authenticated;

COMMIT;
