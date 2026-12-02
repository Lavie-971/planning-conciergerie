-- Run with psql against the production project after migrations.
-- Anonymous access is intentionally limited to the public owner portal token
-- endpoint and two SECURITY DEFINER helpers used by RLS policies.
DO $$
DECLARE
  unexpected_functions text;
  unexpected_sequences text;
  unexpected_dml text;
  permissive_defaults text;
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
      'private.is_user_approved(uuid)'
    );

  IF unexpected_functions IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected functions executable by anon: %', unexpected_functions;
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
