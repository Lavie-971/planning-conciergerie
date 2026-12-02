CREATE OR REPLACE FUNCTION private.sync_signature_internal()
RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
 SELECT concat_ws('|',bookings_revision::text,apartments_revision::text)
 FROM private.sync_revision_state
 WHERE singleton=true;
$function$;
REVOKE ALL ON FUNCTION private.sync_signature_internal() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.sync_signature_internal() TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.sync_signature()
RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO '' AS $function$
 SELECT private.sync_signature_internal();
$function$;
REVOKE ALL ON FUNCTION public.sync_signature() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.sync_signature() TO authenticated,service_role;
