-- Keep calendar synchronization work bounded to approved owners who actually configured an iCal feed.
-- The cursor advances through eligible owners only, avoiding repeated scans of accounts
-- that have no Airbnb or Booking.com calendar URL.
CREATE OR REPLACE FUNCTION public.claim_calendar_sync_batch(p_limit integer DEFAULT 10)
RETURNS TABLE(user_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_last_user_id uuid;
  v_ids uuid[];
  v_limit integer := greatest(1, least(coalesce(p_limit, 10), 10));
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('calendar_sync_cursor'));

  SELECT last_user_id INTO v_last_user_id
  FROM private.calendar_sync_cursor
  WHERE singleton = true
  FOR UPDATE;

  SELECT array_agg(q.user_id ORDER BY q.user_id) INTO v_ids
  FROM (
    SELECT p.user_id
    FROM public.user_profiles p
    WHERE p.status = 'approved'
      AND (v_last_user_id IS NULL OR p.user_id > v_last_user_id)
      AND EXISTS (
        SELECT 1
        FROM public.apartments a
        WHERE a.user_id = p.user_id
          AND a.deleted = false
          AND (
            nullif(pg_catalog.btrim(a.data->>'icalAirbnbUrl'), '') IS NOT NULL
            OR nullif(pg_catalog.btrim(a.data->>'icalBookingUrl'), '') IS NOT NULL
          )
      )
    ORDER BY p.user_id
    LIMIT v_limit
  ) q;

  IF coalesce(pg_catalog.cardinality(v_ids), 0) = 0 THEN
    v_last_user_id := NULL;
    SELECT array_agg(q.user_id ORDER BY q.user_id) INTO v_ids
    FROM (
      SELECT p.user_id
      FROM public.user_profiles p
      WHERE p.status = 'approved'
        AND EXISTS (
          SELECT 1
          FROM public.apartments a
          WHERE a.user_id = p.user_id
            AND a.deleted = false
            AND (
              nullif(pg_catalog.btrim(a.data->>'icalAirbnbUrl'), '') IS NOT NULL
              OR nullif(pg_catalog.btrim(a.data->>'icalBookingUrl'), '') IS NOT NULL
            )
        )
      ORDER BY p.user_id
      LIMIT v_limit
    ) q;
  END IF;

  UPDATE private.calendar_sync_cursor
  SET last_user_id = CASE
      WHEN coalesce(pg_catalog.cardinality(v_ids), 0) = 0 THEN NULL
      ELSE v_ids[pg_catalog.cardinality(v_ids)]
    END,
    updated_at = pg_catalog.now()
  WHERE singleton = true;

  RETURN QUERY
  SELECT pg_catalog.unnest(coalesce(v_ids, ARRAY[]::uuid[]));
END;
$function$;

-- Run the small eligible-owner batch hourly instead of every 15 minutes.
DO $block$
DECLARE
  v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id
  FROM cron.job
  WHERE jobname = 'sync-calendars-hourly'
  ORDER BY jobid
  LIMIT 1;

  IF v_job_id IS NOT NULL THEN
    PERFORM cron.alter_job(v_job_id, schedule := '0 * * * *');
  END IF;
END;
$block$;
