-- SECURITY INVOKER views cannot read base tables without exposing hidden tenant columns.
-- These narrowly projected SECURITY DEFINER functions return only public fields;
-- the public views themselves remain SECURITY INVOKER and contain no tenant IDs.
CREATE OR REPLACE FUNCTION private.public_listings_public_rows()
RETURNS TABLE (
 id uuid, title text, summary text, description text, location text, property_type text,
 max_guests integer, bedroom_count integer, bathroom_count integer, price_from numeric,
 currency text, photo_urls text[], amenities text[], site_slug text, display_order integer,
 price_to numeric, min_notice_days integer, min_nights integer, max_nights integer,
 contract_end_date text, photo_crop jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
 SELECT l.id,l.title,l.summary,l.description,l.location,l.property_type,l.max_guests,
  l.bedroom_count,l.bathroom_count,l.price_from,l.currency,l.photo_urls,l.amenities,
  l.site_slug,l.display_order,l.price_to,l.min_notice_days,l.min_nights,l.max_nights,
  NULL::text,l.photo_crop
 FROM public.public_listings l
 WHERE l.is_published=true
  AND private.is_user_approved(l.user_id)
  AND EXISTS(SELECT 1 FROM public.public_owner_sites s
    WHERE s.user_id=l.user_id AND s.site_slug=l.site_slug AND s.site_enabled=true)
  AND private.is_public_listing_active(l.user_id,l.apartment_id);
$function$;

CREATE OR REPLACE FUNCTION private.public_owner_sites_public_rows()
RETURNS TABLE (
 site_slug text, site_name text, tagline text, description text, hero_photo_url text,
 contact_email text, contact_phone text, whatsapp text, site_texts jsonb
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
 SELECT s.site_slug,s.site_name,s.tagline,s.description,s.hero_photo_url,
  s.contact_email,s.contact_phone,s.whatsapp,s.site_texts
 FROM public.public_owner_sites s
 WHERE s.site_enabled=true AND private.is_user_approved(s.user_id);
$function$;

CREATE OR REPLACE FUNCTION private.public_guest_reviews_public_rows()
RETURNS TABLE (
 listing_id uuid, rating smallint, comment text, display_name text, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
 SELECT r.listing_id,r.rating,r.comment,'Voyageur'::text,r.created_at
 FROM public.guest_reviews r
 WHERE r.is_published=true
  AND EXISTS(SELECT 1 FROM private.public_listings_public_rows() l WHERE l.id=r.listing_id);
$function$;

REVOKE ALL ON FUNCTION private.public_listings_public_rows() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.public_owner_sites_public_rows() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION private.public_guest_reviews_public_rows() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.public_listings_public_rows() TO anon,authenticated;
GRANT EXECUTE ON FUNCTION private.public_owner_sites_public_rows() TO anon,authenticated;
GRANT EXECUTE ON FUNCTION private.public_guest_reviews_public_rows() TO anon,authenticated;

CREATE OR REPLACE VIEW public.public_listings_public
WITH (security_barrier=true,security_invoker=true)
AS SELECT
 id,title,summary,description,location,property_type,max_guests,bedroom_count,bathroom_count,
 price_from::numeric(10,2) AS price_from,currency,photo_urls,amenities,site_slug,display_order,
 price_to,min_notice_days,min_nights,max_nights,contract_end_date,photo_crop
FROM private.public_listings_public_rows();

CREATE OR REPLACE VIEW public.public_owner_sites_public
WITH (security_barrier=true,security_invoker=true)
AS SELECT
 site_slug,site_name,tagline,description,hero_photo_url,contact_email,contact_phone,whatsapp,site_texts
FROM private.public_owner_sites_public_rows();

CREATE OR REPLACE VIEW public.public_guest_reviews
WITH (security_barrier=true,security_invoker=true)
AS SELECT listing_id,rating,comment,display_name,created_at
FROM private.public_guest_reviews_public_rows();

GRANT SELECT ON public.public_listings_public,public.public_owner_sites_public,public.public_guest_reviews TO anon,authenticated;
