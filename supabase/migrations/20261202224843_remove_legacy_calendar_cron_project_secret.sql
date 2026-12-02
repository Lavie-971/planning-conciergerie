-- The dedicated Vault credential is now used by the only calendar cron job.
-- Remove the old project-key secret after the cron has switched to x-cron-secret.
DELETE FROM vault.secrets WHERE name='cron_sync_calendars_key';
