select cron.alter_job(
  1,
  command := $job$
    select net.http_post(
      url := 'https://pezxvjollptmwmadykfk.supabase.co/functions/v1/sync-calendars',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'apikey', (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'cron_sync_calendars_key'
        )
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 120000
    );
  $job$
);
