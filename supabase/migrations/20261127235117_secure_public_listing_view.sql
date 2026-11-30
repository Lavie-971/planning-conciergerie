-- Expose only the non-sensitive apartment fields needed by the public listing view.
alter table public.apartments
  add column if not exists public_contract_end_date text
  generated always as (nullif(data ->> 'contractEndDate', '')) stored;

grant select (id, user_id, deleted, public_contract_end_date)
  on public.apartments to anon;

drop policy if exists "Anon can read apartments backing published listings" on public.apartments;
create policy "Anon can read apartments backing published listings"
  on public.apartments for select to anon
  using (
    deleted = false
    and exists (
      select 1
      from public.public_listings l
      join public.public_owner_sites s
        on s.user_id = l.user_id and s.site_slug = l.site_slug
      where l.user_id = apartments.user_id
        and l.apartment_id = apartments.id
        and l.is_published = true
        and s.site_enabled = true
    )
  );

create or replace view public.public_listings_public
with (security_invoker = true)
as
select
  l.id,
  l.title,
  l.summary,
  l.description,
  l.location,
  l.property_type,
  l.max_guests,
  l.bedroom_count,
  l.bathroom_count,
  l.price_from,
  l.currency,
  l.photo_urls,
  l.amenities,
  l.site_slug,
  l.display_order,
  l.price_to,
  l.min_notice_days,
  l.min_nights,
  l.max_nights,
  a.public_contract_end_date as contract_end_date
from public.public_listings l
join public.public_owner_sites s
  on s.user_id = l.user_id and s.site_slug = l.site_slug
join public.apartments a
  on a.user_id = l.user_id and a.id = l.apartment_id
where l.is_published = true
  and s.site_enabled = true
  and a.deleted = false
  and case
    when a.public_contract_end_date is null then true
    when a.public_contract_end_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      then a.public_contract_end_date::date >= (now() at time zone 'America/Guadeloupe')::date
    else false
  end;
