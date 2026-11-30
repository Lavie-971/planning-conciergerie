create index if not exists saas_alerts_resolved_by_idx on public.saas_alerts(resolved_by);
create index if not exists saas_subscriptions_plan_id_idx on public.saas_subscriptions(plan_id);

drop policy if exists "Admins manage SaaS plans" on public.saas_plans;
create policy "Admins insert SaaS plans" on public.saas_plans
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update SaaS plans" on public.saas_plans
  for update to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "Admins delete SaaS plans" on public.saas_plans
  for delete to authenticated using ((select public.is_admin()));

drop policy if exists "Admins manage SaaS subscriptions" on public.saas_subscriptions;
create policy "Admins insert SaaS subscriptions" on public.saas_subscriptions
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins update SaaS subscriptions" on public.saas_subscriptions
  for update to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));
create policy "Admins delete SaaS subscriptions" on public.saas_subscriptions
  for delete to authenticated using ((select public.is_admin()));
