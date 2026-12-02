-- Make public projections run with the caller's table grants and RLS.
CREATE OR REPLACE VIEW public.public_listings_public
WITH (security_barrier = true, security_invoker = true)
AS
SELECT
 l.id,l.title,l.summary,l.description,l.location,l.property_type,l.max_guests,
 l.bedroom_count,l.bathroom_count,l.price_from,l.currency,l.photo_urls,l.amenities,
 l.site_slug,l.display_order,l.price_to,l.min_notice_days,l.min_nights,l.max_nights,
 NULL::text AS contract_end_date,l.photo_crop
FROM public.public_listings l
WHERE l.is_published=true;

CREATE OR REPLACE VIEW public.public_owner_sites_public
WITH (security_barrier = true, security_invoker = true)
AS
SELECT s.site_slug,s.site_name,s.tagline,s.description,s.hero_photo_url,
 s.contact_email,s.contact_phone,s.whatsapp,s.site_texts
FROM public.public_owner_sites s
WHERE s.site_enabled=true;

CREATE OR REPLACE VIEW public.public_guest_reviews
WITH (security_barrier = true, security_invoker = true)
AS
SELECT r.listing_id,r.rating,r.comment,'Voyageur'::text AS display_name,r.created_at
FROM public.guest_reviews r
WHERE r.is_published=true;

GRANT SELECT ON public.public_listings_public,public.public_owner_sites_public,public.public_guest_reviews TO anon,authenticated;
