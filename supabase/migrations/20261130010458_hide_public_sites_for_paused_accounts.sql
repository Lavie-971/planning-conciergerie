-- Ensure account suspension also removes public-site visibility, not only booking intake.
CREATE OR REPLACE FUNCTION private.is_user_approved(target_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles p
    WHERE p.user_id = target_user_id
      AND p.status = 'approved'
  );
$function$;

REVOKE ALL ON FUNCTION private.is_user_approved(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private.is_user_approved(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Anon can read enabled public sites" ON public.public_owner_sites;
CREATE POLICY "Anon can read enabled public sites"
ON public.public_owner_sites
FOR SELECT
TO anon
USING (site_enabled = true AND private.is_user_approved(user_id));

DROP POLICY IF EXISTS "Anon can read published listings for enabled sites" ON public.public_listings;
CREATE POLICY "Anon can read published listings for enabled sites"
ON public.public_listings
FOR SELECT
TO anon
USING (
  is_published = true
  AND private.is_user_approved(user_id)
  AND EXISTS (
    SELECT 1
    FROM public.public_owner_sites s
    WHERE s.user_id = public_listings.user_id
      AND s.site_slug = public_listings.site_slug
      AND s.site_enabled = true
  )
);

DROP POLICY IF EXISTS "Anon can read apartments backing published listings" ON public.apartments;
CREATE POLICY "Anon can read apartments backing published listings"
ON public.apartments
FOR SELECT
TO anon
USING (
  deleted = false
  AND EXISTS (
    SELECT 1
    FROM public.public_listings l
    JOIN public.public_owner_sites s
      ON s.user_id = l.user_id AND s.site_slug = l.site_slug
    WHERE l.user_id = apartments.user_id
      AND l.apartment_id = apartments.id
      AND l.is_published = true
      AND s.site_enabled = true
      AND private.is_user_approved(l.user_id)
  )
);

CREATE OR REPLACE VIEW public.public_listings_public
WITH (security_invoker = true)
AS
SELECT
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
  a.public_contract_end_date AS contract_end_date,
  l.photo_crop
FROM public.public_listings l
JOIN public.public_owner_sites s
  ON s.user_id = l.user_id AND s.site_slug = l.site_slug
JOIN public.apartments a
  ON a.user_id = l.user_id AND a.id = l.apartment_id
WHERE l.is_published = true
  AND s.site_enabled = true
  AND a.deleted = false
  AND private.is_user_approved(l.user_id)
  AND CASE
    WHEN a.public_contract_end_date IS NULL THEN true
    WHEN a.public_contract_end_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      THEN a.public_contract_end_date::date >= (now() AT TIME ZONE 'America/Guadeloupe')::date
    ELSE false
  END;
