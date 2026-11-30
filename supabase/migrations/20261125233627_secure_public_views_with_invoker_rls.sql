-- Public site rows: only enabled sites are visible to anonymous visitors.
grant select (site_slug, site_enabled, site_name, tagline, description, hero_photo_url,
              contact_email, contact_phone, whatsapp, site_texts)
on public.public_owner_sites to anon;
drop policy if exists "Anon can read enabled public sites" on public.public_owner_sites;
create policy "Anon can read enabled public sites"
on public.public_owner_sites for select to anon
using (site_enabled = true);

-- Public listings: only published listings belonging to an enabled site.
grant select (id, title, summary, description, location, property_type, max_guests,
              bedroom_count, bathroom_count, price_from, currency, photo_urls,
              amenities, site_slug, display_order, is_published)
on public.public_listings to anon;
drop policy if exists "Anon can read published listings for enabled sites" on public.public_listings;
create policy "Anon can read published listings for enabled sites"
on public.public_listings for select to anon
using (
  is_published = true
  and site_slug in (select s.site_slug from public.public_owner_sites s where s.site_enabled = true)
);

-- Reviews: only published reviews attached to listings already visible publicly.
grant select (listing_id, rating, comment, created_at, is_published)
on public.guest_reviews to anon;
drop policy if exists "Anon can read published reviews on public listings" on public.guest_reviews;
create policy "Anon can read published reviews on public listings"
on public.guest_reviews for select to anon
using (
  is_published = true
  and listing_id in (select l.id from public.public_listings l where l.is_published = true)
);

-- Views now run with caller permissions and caller RLS policies.
create or replace view public.public_owner_sites_public
with (security_barrier = true, security_invoker = true)
as
select site_slug, site_name, tagline, description, hero_photo_url,
       contact_email, contact_phone, whatsapp, site_texts
from public.public_owner_sites
where site_enabled = true;

create or replace view public.public_listings_public
with (security_barrier = true, security_invoker = true)
as
select l.id, l.title, l.summary, l.description, l.location, l.property_type,
       l.max_guests, l.bedroom_count, l.bathroom_count, l.price_from,
       l.currency, l.photo_urls, l.amenities, l.site_slug, l.display_order
from public.public_listings l
join public.public_owner_sites s on s.site_slug = l.site_slug
where l.is_published = true and s.site_enabled = true;

create or replace view public.public_guest_reviews
with (security_barrier = true, security_invoker = true)
as
select r.listing_id, r.rating, r.comment, 'Voyageur'::text as display_name, r.created_at
from public.guest_reviews r
join public.public_listings l on l.id = r.listing_id
where r.is_published = true and l.is_published = true;

revoke all on public.public_owner_sites from anon;
revoke all on public.public_listings from anon;
revoke all on public.guest_reviews from anon;
