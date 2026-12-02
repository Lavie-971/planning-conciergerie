-- Preserve missing booking totals as NULL and exclude "ne me concerne pas"
-- bookings from the owner portal payload at the database boundary.
DO $migration$
DECLARE
  current_definition text;
  updated_definition text;
BEGIN
  SELECT pg_get_functiondef('private.owner_portal_get(text,integer)'::regprocedure)
    INTO current_definition;

  updated_definition := replace(
    current_definition,
    $$'total', coalesce(nullif(b.data->>'total','')::numeric,0)$$,
    $$'total', nullif(b.data->>'total','')::numeric$$
  );

  IF updated_definition = current_definition
     AND position($$'total', nullif(b.data->>'total','')::numeric$$ IN current_definition) = 0 THEN
    RAISE EXCEPTION 'Champ total introuvable dans private.owner_portal_get';
  END IF;

  current_definition := updated_definition;
  updated_definition := replace(
    current_definition,
    $$AND b.deleted = false
            AND b.data->>'apartmentId' = a.id$$,
    $$AND b.deleted = false
            AND coalesce(b.data->>'status','') <> 'nemeconcerne'
            AND b.data->>'apartmentId' = a.id$$
  );

  IF updated_definition = current_definition
     AND position($$AND coalesce(b.data->>'status','') <> 'nemeconcerne'$$ IN current_definition) = 0 THEN
    RAISE EXCEPTION 'Emplacement du filtre status introuvable dans private.owner_portal_get';
  END IF;

  IF updated_definition <> pg_get_functiondef('private.owner_portal_get(text,integer)'::regprocedure) THEN
    EXECUTE updated_definition;
  END IF;
END
$migration$;
