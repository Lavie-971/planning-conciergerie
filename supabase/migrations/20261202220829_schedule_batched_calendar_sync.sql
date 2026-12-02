-- Run the bounded cursor-based iCal sync batch every 15 minutes.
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
    PERFORM cron.alter_job(v_job_id, schedule := '*/15 * * * *');
  END IF;
END;
$block$;
