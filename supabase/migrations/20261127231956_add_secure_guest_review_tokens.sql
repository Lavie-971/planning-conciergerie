alter table public.guest_reviews add column if not exists booking_id text;
create unique index if not exists guest_reviews_user_booking_unique
  on public.guest_reviews(user_id, booking_id) where booking_id is not null;

create table if not exists public.guest_review_tokens (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  owner_user_id uuid not null,
  listing_id uuid not null references public.public_listings(id) on delete cascade,
  booking_id text not null,
  guest_name text not null default 'Voyageur',
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.guest_review_tokens enable row level security;
revoke all on public.guest_review_tokens from anon, authenticated;
grant all on public.guest_review_tokens to service_role;
