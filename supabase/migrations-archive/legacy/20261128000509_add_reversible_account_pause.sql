alter table public.user_profiles drop constraint if exists user_profiles_status_check;
alter table public.user_profiles add constraint user_profiles_status_check check (status = any (array['pending','approved','rejected','paused']::text[]));
create or replace function public.admin_set_user_status(target_user_id uuid, new_status text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not public.is_admin() then
    raise exception 'Accès administrateur requis';
  end if;
  if new_status not in ('approved','rejected','paused') then
    raise exception 'Statut invalide';
  end if;
  update public.user_profiles
  set status = new_status, updated_at = now()
  where user_id = target_user_id and role = 'user';
  if not found then
    raise exception 'Utilisateur introuvable';
  end if;
end;
$function$;
revoke all on function public.admin_set_user_status(uuid,text) from public, anon;
grant execute on function public.admin_set_user_status(uuid,text) to authenticated;
