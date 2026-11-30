create or replace function public.keep_project_active()
returns boolean
language sql
security invoker
set search_path = ''
as $function$
  select true;
$function$;

revoke execute on function public.keep_project_active() from public;
grant execute on function public.keep_project_active() to anon, authenticated, service_role;
