-- Preserve the manager-selected commission mode in owner portal payloads.
-- The token validation, expiry, account approval and rate limiting remain unchanged.
DO $migration$
DECLARE
  current_definition text;
  updated_definition text;
BEGIN
  SELECT pg_get_functiondef('private.owner_portal_get(text,integer)'::regprocedure)
    INTO current_definition;

  IF position('commissionMode' IN current_definition) > 0 THEN
    RAISE NOTICE 'owner_portal_get transmet déjà commissionMode';
  ELSE
    updated_definition := replace(
      current_definition,
      $$'commissionPercent', nullif(b.data->>'commissionPercent','')::numeric$$,
      $$'commissionPercent', nullif(b.data->>'commissionPercent','')::numeric,
            'commissionMode', b.data->>'commissionMode'$$
    );

    IF updated_definition = current_definition THEN
      RAISE EXCEPTION 'Impossible de trouver le champ commissionPercent dans owner_portal_get';
    END IF;

    EXECUTE updated_definition;
  END IF;
END
$migration$;
