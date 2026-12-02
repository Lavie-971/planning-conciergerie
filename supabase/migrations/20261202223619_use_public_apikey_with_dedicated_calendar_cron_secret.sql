-- Separate public project key (gateway identification) from the private cron credential.
DO $$
DECLARE v_job_id bigint;
BEGIN
  SELECT jobid INTO v_job_id FROM cron.job WHERE jobname='sync-calendars-hourly' LIMIT 1;
  IF v_job_id IS NOT NULL THEN PERFORM cron.unschedule(v_job_id); END IF;
  PERFORM cron.schedule(
    'sync-calendars-hourly','*/15 * * * *',
    $command$
      select net.http_post(
        url := 'https://pezxvjollptmwmadykfk.supabase.co/functions/v1/sync-calendars',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'apikey','sb_publishable_18iXDJZ_uUphC2DeZA60wQ__cZTIiC_',
          'x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='cron_sync_calendars_secret')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 120000
      );
    $command$
  );
END $$;
