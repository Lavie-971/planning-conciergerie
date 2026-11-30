grant select (
  id, user_id, apartment_id, is_published, title, summary, description,
  location, property_type, max_guests, bedroom_count, bathroom_count,
  price_from, currency, photo_urls, amenities, site_slug, display_order,
  price_to, min_notice_days, min_nights, max_nights
) on public.public_listings to anon;
grant select (user_id, site_slug, site_enabled)
  on public.public_owner_sites to anon;
