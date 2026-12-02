-- The owner portal is a token-protected public endpoint; signed-in users do not need this RPC.
REVOKE EXECUTE ON FUNCTION public.owner_portal_get(text, integer) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.owner_portal_get(text, integer) TO anon;
