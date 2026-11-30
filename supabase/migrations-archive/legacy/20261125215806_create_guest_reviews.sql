create table if not exists public.guest_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_id uuid not null references public.public_listings(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '',
  display_name text not null default 'Voyageur',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint guest_reviews_comment_length check (char_length(comment) <= 2000),
  constraint guest_reviews_display_name_length check (char_length(display_name) <= 80)
);
create index if not exists guest_reviews_listing_published_idx
 on public.guest_reviews (listing_id, is_published, created_at desc);
alter table public.guest_reviews enable row level security;
grant select on public.guest_reviews to anon, authenticated;
grant insert, update, delete on public.guest_reviews to authenticated;
drop policy if exists "Public can read published reviews for public listings" on public.guest_reviews;
create policy "Public can read published reviews for public listings"
 on public.guest_reviews for select to anon
 using (
  is_published = true and exists (
   select 1 from public.public_listings l
   join public.public_owner_sites s on s.user_id = l.user_id and s.site_slug = l.site_slug
   where l.id = guest_reviews.listing_id
    and l.user_id = guest_reviews.user_id
    and l.is_published = true and s.site_enabled = true
  )
 );
drop policy if exists "Owners manage their own guest reviews" on public.guest_reviews;
create policy "Owners manage their own guest reviews"
 on public.guest_reviews for all to authenticated
 using (user_id = (select auth.uid()))
 with check (
  user_id = (select auth.uid()) and exists (
   select 1 from public.public_listings l
   where l.id = guest_reviews.listing_id and l.user_id = (select auth.uid())
  )
 );
