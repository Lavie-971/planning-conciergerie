-- SaaS foundation: plans, subscriptions, usage, security/performance alerts.
create table if not exists public.saas_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z0-9_-]{2,40}$'),
  name text not null check (char_length(name) between 2 and 80),
  monthly_price_cents integer not null default 0 check (monthly_price_cents >= 0),
  annual_price_cents integer not null default 0 check (annual_price_cents >= 0),
  currency text not null default 'EUR' check (currency ~ '^[A-Z]{3}$'),
  max_properties integer check (max_properties is null or max_properties >= 0),
  max_sites integer check (max_sites is null or max_sites >= 0),
  features jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.saas_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid references public.saas_plans(id) on delete restrict,
  status text not null default 'incomplete'
    check (status in ('trialing','active','past_due','canceled','incomplete','paused')),
  billing_provider text not null default 'manual'
    check (billing_provider in ('manual','stripe')),
  provider_customer_id text,
  provider_subscription_id text,
  current_period_start timestamptz,
  current_period_end timestamptz,
  trial_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (billing_provider, provider_subscription_id)
);
create index if not exists saas_subscriptions_user_status_idx
  on public.saas_subscriptions(user_id, status, current_period_end desc);
create table if not exists public.saas_usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (char_length(event_type) between 2 and 80),
  resource_id text,
  quantity integer not null default 1 check (quantity > 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists saas_usage_events_user_created_idx
  on public.saas_usage_events(user_id, created_at desc);
create table if not exists public.saas_alerts (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('security','performance','availability','billing')),
  severity text not null check (severity in ('info','warning','critical')),
  status text not null default 'open' check (status in ('open','acknowledged','resolved')),
  source text not null,
  title text not null check (char_length(title) between 3 and 180),
  detail text not null default '',
  fingerprint text,
  metadata jsonb not null default '{}'::jsonb,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  occurrence_count integer not null default 1 check (occurrence_count > 0),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create unique index if not exists saas_alerts_open_fingerprint_idx
  on public.saas_alerts(fingerprint) where status <> 'resolved' and fingerprint is not null;
create index if not exists saas_alerts_status_recent_idx
  on public.saas_alerts(status, severity, last_seen_at desc);
create table if not exists public.saas_health_checks (
  id bigint generated always as identity primary key,
  component text not null,
  status text not null check (status in ('ok','degraded','down')),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  details jsonb not null default '{}'::jsonb,
  checked_at timestamptz not null default now()
);
create index if not exists saas_health_checks_component_recent_idx
  on public.saas_health_checks(component, checked_at desc);

-- The guest-review listing foreign key needs an index for joins and cascades.
create index if not exists guest_review_tokens_listing_id_idx
  on public.guest_review_tokens(listing_id);

-- Keep privileged RPCs callable only by the roles that need them.
revoke all on function public.admin_set_user_status(uuid,text) from public, anon;
grant execute on function public.admin_set_user_status(uuid,text) to authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.owner_portal_create_link(text) from public, anon;
grant execute on function public.owner_portal_create_link(text) to authenticated;
revoke all on function public.owner_portal_revoke_link(text) from public, anon;
grant execute on function public.owner_portal_revoke_link(text) to authenticated;
revoke all on function public.owner_portal_get(text,integer) from public, authenticated;
grant execute on function public.owner_portal_get(text,integer) to anon;

alter table public.saas_plans enable row level security;
alter table public.saas_subscriptions enable row level security;
alter table public.saas_usage_events enable row level security;
alter table public.saas_alerts enable row level security;
alter table public.saas_health_checks enable row level security;

grant select on public.saas_plans to anon, authenticated;
grant select on public.saas_subscriptions to authenticated;
grant select on public.saas_usage_events to authenticated;
grant select, update on public.saas_alerts to authenticated;
grant select on public.saas_health_checks to authenticated;

drop policy if exists "Active SaaS plans are public" on public.saas_plans;
create policy "Active SaaS plans are public" on public.saas_plans
  for select to anon, authenticated using (is_active = true or (select public.is_admin()));
drop policy if exists "Admins manage SaaS plans" on public.saas_plans;
create policy "Admins manage SaaS plans" on public.saas_plans
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Users read own SaaS subscription" on public.saas_subscriptions;
create policy "Users read own SaaS subscription" on public.saas_subscriptions
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));
drop policy if exists "Admins manage SaaS subscriptions" on public.saas_subscriptions;
create policy "Admins manage SaaS subscriptions" on public.saas_subscriptions
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Users read own SaaS usage" on public.saas_usage_events;
create policy "Users read own SaaS usage" on public.saas_usage_events
  for select to authenticated using (user_id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "Admins manage SaaS alerts" on public.saas_alerts;
create policy "Admins manage SaaS alerts" on public.saas_alerts
  for all to authenticated using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Admins read SaaS health checks" on public.saas_health_checks;
create policy "Admins read SaaS health checks" on public.saas_health_checks
  for select to authenticated using ((select public.is_admin()));

comment on table public.saas_subscriptions is 'SaaS subscription state. Provider webhook/service role owns billing writes; users may read only their own row.';
comment on table public.saas_alerts is 'Security, performance, availability and billing alerts. Admin-only UI access; service role writes monitor events.';
comment on table public.saas_health_checks is 'Append-only platform health and latency history. Admin-only read; service role writes checks.';
comment on view public.public_listings_public is 'Public projection intentionally uses owner privileges to filter against private apartment contract data; do not expose apartments directly to anon.';
