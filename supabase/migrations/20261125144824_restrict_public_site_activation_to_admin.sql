create or replace function public.prevent_owner_site_self_activation()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
begin
  if new.site_enabled is distinct from old.site_enabled
     and not exists (
       select 1
       from public.user_profiles p
       where p.user_id = auth.uid()
         and p.role = 'admin'
         and p.status = 'approved'
     ) then
    raise exception 'Seul l’administrateur de la plateforme peut activer ou désactiver un site.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_owner_site_self_activation on public.public_owner_sites;
create trigger trg_prevent_owner_site_self_activation
before update of site_enabled on public.public_owner_sites
for each row execute function public.prevent_owner_site_self_activation();
