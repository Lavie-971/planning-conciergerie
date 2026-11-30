create table if not exists public.public_booking_requests (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid not null references public.public_listings(id) on delete restrict,
  apartment_id text not null,
  site_slug text not null,
  guest_name text not null,
  guest_email text not null,
  guest_phone text not null default '',
  checkin date not null,
  checkout date not null,
  adults integer not null default 1,
  children integer not null default 0,
  babies integer not null default 0,
  message text not null default '',
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','expired')),
  booking_id text,
  decision_note text not null default '',
  decided_at timestamptz,
  expires_at timestamptz not null default (now() + interval '48 hours'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_booking_requests_dates_check check (checkout > checkin),
  constraint public_booking_requests_guests_check check (adults >= 1 and children >= 0 and babies >= 0)
);

create index if not exists public_booking_requests_owner_status_idx
  on public.public_booking_requests (owner_user_id, status, created_at desc);

create index if not exists public_booking_requests_apartment_dates_idx
  on public.public_booking_requests (owner_user_id, apartment_id, checkin, checkout)
  where status = 'pending';

alter table public.public_booking_requests enable row level security;

drop policy if exists "Managers can read their own public booking requests"
  on public.public_booking_requests;

create policy "Managers can read their own public booking requests"
  on public.public_booking_requests
  for select
  to authenticated
  using ((select auth.uid()) = owner_user_id);

revoke all on table public.public_booking_requests from anon, authenticated;
grant select on table public.public_booking_requests to authenticated;
