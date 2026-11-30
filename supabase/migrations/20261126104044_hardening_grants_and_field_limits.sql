revoke truncate, trigger, references on public.user_profiles, public.public_owner_sites, public.public_listings, public.guest_reviews from authenticated, anon;

alter table public.public_listings
  add constraint public_listings_title_length check (char_length(title) <= 160),
  add constraint public_listings_summary_length check (char_length(summary) <= 400),
  add constraint public_listings_description_length check (char_length(description) <= 8000),
  add constraint public_listings_location_length check (char_length(location) <= 160),
  add constraint public_listings_property_type_length check (char_length(property_type) <= 80),
  add constraint public_listings_photos_size check (coalesce(cardinality(photo_urls),0) <= 40 and octet_length(coalesce(array_to_string(photo_urls,','),'')) <= 20000),
  add constraint public_listings_amenities_size check (coalesce(cardinality(amenities),0) <= 60);

alter table public.public_owner_sites
  add constraint public_owner_sites_name_length check (char_length(site_name) <= 120),
  add constraint public_owner_sites_tagline_length check (char_length(tagline) <= 200),
  add constraint public_owner_sites_description_length check (char_length(description) <= 2000),
  add constraint public_owner_sites_contact_length check (char_length(contact_email) <= 254 and char_length(contact_phone) <= 50 and char_length(whatsapp) <= 30 and char_length(domain_requested) <= 253),
  add constraint public_owner_sites_texts_size check (octet_length(site_texts::text) <= 50000);
