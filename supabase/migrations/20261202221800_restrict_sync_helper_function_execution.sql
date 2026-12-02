-- Restrict helper execution while preserving authenticated index maintenance and service-role use.
REVOKE ALL ON FUNCTION private.bump_sync_revision() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.try_parse_iso_date(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.try_parse_iso_date(text) TO authenticated, service_role;
