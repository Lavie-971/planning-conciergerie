-- Run with psql against the production project after migrations.
-- Anonymous access is intentionally limited to the public owner portal token
-- endpoint, two SECURITY DEFINER helpers used by RLS policies, and three
-- narrowly projected SECURITY DEFINER readers backing SECURITY INVOKER public views.
DO $$
DECLARE
  unexpected_functions text;
  unexpected_sequences text;
  unexpected_dml text;
  permissive_defaults text;
  exposed_internal_columns text;
BEGIN
  SELECT string_agg(p.oid::regprocedure::text, ', ' ORDER BY p.oid::regprocedure::text)
    INTO unexpected_functions
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname IN ('public', 'private')
    AND has_function_privilege('anon', p.oid, 'EXECUTE')
    AND p.oid::regprocedure::text NOT IN (
      'owner_portal_get(text,integer)',
      'public.owner_portal_get(text,integer)',
      'private.owner_portal_get(text,integer)',
      'private.is_public_listing_active(uuid,text)',
      'private.is_user_approved(uuid)',
      'private.public_listings_public_rows()',
      'private.public_owner_sites_public_rows()',
      'private.public_guest_reviews_public_rows()'
    );

  IF unexpected_functions IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected functions executable by anon: %', unexpected_functions;
  END IF;

  SELECT string_agg(table_name || '.' || column_name, ', ' ORDER BY table_name, column_name)
    INTO exposed_internal_columns
  FROM information_schema.column_privileges
  WHERE table_schema='public' AND grantee='anon'
    AND (table_name,column_name) IN (
      ('apartments','user_id'),
      ('apartments','public_contract_end_date'),
      ('public_listings','user_id'),
      ('public_listings','apartment_id'),
      ('public_owner_sites','user_id')
    );
  IF exposed_internal_columns IS NOT NULL THEN
    RAISE EXCEPTION 'Sensitive tenant or contract columns are exposed to anon: %', exposed_internal_columns;
  END IF;

  IF NOT has_table_privilege('anon','public.public_listings_public','SELECT')
     OR NOT has_table_privilege('anon','public.public_owner_sites_public','SELECT')
     OR NOT has_table_privilege('anon','public.public_guest_reviews','SELECT') THEN
    RAISE EXCEPTION 'Public security-barrier views must remain readable by anon';
  END IF;
  IF EXISTS (SELECT 1 FROM public.public_listings_public WHERE contract_end_date IS NOT NULL) THEN
    RAISE EXCEPTION 'Public listings view must not reveal the management contract end date';
  END IF;
  IF has_table_privilege('authenticated','public.guest_reviews','INSERT')
     OR has_column_privilege('authenticated','public.guest_reviews','comment','UPDATE')
     OR has_column_privilege('authenticated','public.guest_reviews','rating','UPDATE')
     OR NOT has_column_privilege('authenticated','public.guest_reviews','is_published','UPDATE') THEN
    RAISE EXCEPTION 'Guest review writes must be limited to moderation visibility';
  END IF;
  IF has_table_privilege('authenticated','public.agenda_events','TRUNCATE')
     OR has_table_privilege('authenticated','public.personal_agenda_events','TRUNCATE') THEN
    RAISE EXCEPTION 'Authenticated users must not have TRUNCATE on agenda tables';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid='auth.users'::regclass AND tgname='on_auth_user_created' AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'Auth user profile creation trigger is missing';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM cron.job
    WHERE jobname='sync-calendars-hourly' AND active=true
      AND schedule='*/15 * * * *'
      AND command LIKE '%cron_sync_calendars_secret%'
      AND command NOT LIKE '%cron_sync_calendars_key%'
  ) OR NOT EXISTS (
    SELECT 1 FROM vault.secrets WHERE name='cron_sync_calendars_secret'
  ) OR EXISTS (
    SELECT 1 FROM vault.secrets WHERE name='cron_sync_calendars_key'
  ) THEN
    RAISE EXCEPTION 'Dedicated calendar cron Vault secret/job configuration is incomplete';
  END IF;
  IF has_function_privilege('anon','public.claim_manual_calendar_sync(uuid)','EXECUTE')
     OR has_function_privilege('authenticated','public.claim_manual_calendar_sync(uuid)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.claim_manual_calendar_sync(uuid)','EXECUTE')
     OR has_function_privilege('anon','public.verify_calendar_sync_cron_secret(text)','EXECUTE')
     OR has_function_privilege('authenticated','public.verify_calendar_sync_cron_secret(text)','EXECUTE')
     OR NOT has_function_privilege('service_role','public.verify_calendar_sync_cron_secret(text)','EXECUTE') THEN
    RAISE EXCEPTION 'Calendar sync control RPC privileges are not restricted to service_role';
  END IF;

  SELECT string_agg(n.nspname || '.' || c.relname, ', ' ORDER BY n.nspname, c.relname)
    INTO unexpected_sequences
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE c.relkind = 'S'
    AND n.nspname = 'public'
    AND (
      has_sequence_privilege('anon', c.oid, 'USAGE')
      OR has_sequence_privilege('anon', c.oid, 'SELECT')
      OR has_sequence_privilege('anon', c.oid, 'UPDATE')
    );

  IF unexpected_sequences IS NOT NULL THEN
    RAISE EXCEPTION 'Sequences directly accessible by anon: %', unexpected_sequences;
  END IF;

  SELECT string_agg(n.nspname || '.' || c.relname, ', ' ORDER BY n.nspname, c.relname)
    INTO unexpected_dml
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
    AND (
      has_table_privilege('anon', c.oid, 'INSERT')
      OR has_table_privilege('anon', c.oid, 'UPDATE')
      OR has_table_privilege('anon', c.oid, 'DELETE')
      OR has_table_privilege('anon', c.oid, 'TRUNCATE')
      OR has_table_privilege('anon', c.oid, 'REFERENCES')
      OR has_table_privilege('anon', c.oid, 'TRIGGER')
    );

  IF unexpected_dml IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected direct write privileges for anon: %', unexpected_dml;
  END IF;

  SELECT string_agg(n.nspname || ' default ACL type ' || d.defaclobjtype::text, ', ')
    INTO permissive_defaults
  FROM pg_default_acl d
  JOIN pg_namespace n ON n.oid = d.defaclnamespace
  CROSS JOIN LATERAL aclexplode(d.defaclacl) acl
  WHERE d.defaclrole = 'postgres'::regrole
    AND n.nspname = 'public'
    AND d.defaclobjtype IN ('r', 'S', 'f')
    AND acl.grantee IN (
      0,
      (SELECT oid FROM pg_roles WHERE rolname = 'anon'),
      (SELECT oid FROM pg_roles WHERE rolname = 'authenticated')
    );

  IF permissive_defaults IS NOT NULL THEN
    RAISE EXCEPTION 'Public default privileges still grant access to anon/authenticated/PUBLIC: %', permissive_defaults;
  END IF;
END
$$;

SELECT 'OK: anonymous grants and public default privileges are restricted.' AS result;
