revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.admin_set_user_status(uuid, text) from public, anon;
grant execute on function public.admin_set_user_status(uuid, text) to authenticated;

revoke all on function public.owner_portal_create_link(text) from public, anon;
grant execute on function public.owner_portal_create_link(text) to authenticated;

revoke all on function public.owner_portal_revoke_link(text) from public, anon;
grant execute on function public.owner_portal_revoke_link(text) to authenticated;

-- owner_portal_get remains executable by anon/authenticated intentionally:
-- it validates a high-entropy, expiring, revocable token before returning owner-scoped data.
