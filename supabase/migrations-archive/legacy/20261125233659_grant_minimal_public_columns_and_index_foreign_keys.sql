-- Restore only the columns needed by security-invoker public views and RLS filters.
grant select (site_slug, site_enabled, site_name, tagline, description, hero_photo_url,
              contact_email, contact_phone, whatsapp, site_texts)
on public.public_owner_sites to anon;

grant select (id, title, summary, description, location, property_type, max_guests,
              bedroom_count, bathroom_count, price_from, currency, photo_urls,
              amenities, site_slug, display_order, is_published)
on public.public_listings to anon;

grant select (listing_id, rating, comment, created_at, is_published)
on public.guest_reviews to anon;

-- Cover foreign keys reported by the Supabase performance advisor.
create index if not exists guest_reviews_user_id_idx
  on public.guest_reviews (user_id);
create index if not exists public_booking_requests_listing_id_idx
  on public.public_booking_requests (listing_id);
create index if not exists public_listings_owner_site_fk_idx
  on public.public_listings (user_id, site_slug);
