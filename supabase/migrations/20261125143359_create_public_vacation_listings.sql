create table if not exists public.public_listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  apartment_id text not null,
  title text not null default '',
  summary text not null default '',
  description text not null default '',
  location text not null default '',
  property_type text not null default '',
  max_guests integer,
  bedroom_count integer,
  bathroom_count integer,
  price_from numeric(10,2),
  currency text not null default 'EUR',
  photo_urls text[] not null default '{}',
  amenities text[] not null default '{}',
  is_published boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint public_listings_apartment_unique unique (user_id, apartment_id),
  constraint public_listings_apartment_fk foreign key (user_id, apartment_id)
    references public.apartments(user_id, id) on delete cascade
);

alter table public.public_listings enable row level security;

grant select on public.public_listings to anon;
grant select, insert, update, delete on public.public_listings to authenticated;

drop policy if exists "Public can read published listings" on public.public_listings;
create policy "Public can read published listings"
on public.public_listings for select to anon
using (is_published = true);

drop policy if exists "Admins can manage public listings" on public.public_listings;
create policy "Admins can manage public listings"
on public.public_listings for all to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

insert into public.public_listings (
  user_id, apartment_id, title, location, property_type, max_guests, bedroom_count, display_order
)
select
  a.user_id,
  a.id,
  coalesce(nullif(a.data->>'name',''), 'Logement à découvrir'),
  coalesce(a.data->>'commune','Guadeloupe'),
  coalesce(a.data->>'propertyType',''),
  nullif(a.data->>'maxGuests','')::integer,
  nullif(a.data->>'bedroomCount','')::integer,
  coalesce(nullif(a.data->>'sortOrder','')::integer, 0)
from public.apartments a
join public.user_profiles p on p.user_id = a.user_id
where a.deleted = false and p.role = 'admin' and p.status = 'approved'
on conflict (user_id, apartment_id) do nothing;
