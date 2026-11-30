BEGIN;

-- A public calendar must never disclose dates for a deleted property or an expired contract.
CREATE OR REPLACE FUNCTION public.get_public_listing_availability(
  p_listing_id uuid,
  p_from date,
  p_to date
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  v_owner uuid;
  v_apartment text;
  v_site_enabled boolean;
  v_owner_approved boolean;
  v_apartment_deleted boolean;
  v_contract_end_raw text;
  v_contract_end date;
  v_ranges jsonb;
BEGIN
  IF p_from IS NULL OR p_to IS NULL OR p_to <= p_from OR (p_to - p_from) > 400 THEN
    RAISE EXCEPTION 'Période invalide';
  END IF;

  SELECT
    l.user_id,
    l.apartment_id,
    s.site_enabled,
    EXISTS (
      SELECT 1
      FROM public.user_profiles p
      WHERE p.user_id = l.user_id AND p.status = 'approved'
    ),
    a.deleted,
    NULLIF(pg_catalog.btrim(a.public_contract_end_date), '')
  INTO
    v_owner,
    v_apartment,
    v_site_enabled,
    v_owner_approved,
    v_apartment_deleted,
    v_contract_end_raw
  FROM public.public_listings l
  JOIN public.public_owner_sites s
    ON s.user_id = l.user_id AND s.site_slug = l.site_slug
  JOIN public.apartments a
    ON a.user_id = l.user_id AND a.id = l.apartment_id
  WHERE l.id = p_listing_id
    AND l.is_published = true;

  IF v_owner IS NULL
     OR v_site_enabled IS DISTINCT FROM true
     OR v_owner_approved IS DISTINCT FROM true
     OR v_apartment_deleted IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Logement non disponible';
  END IF;

  IF v_contract_end_raw IS NOT NULL THEN
    IF v_contract_end_raw !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
      RAISE EXCEPTION 'Logement non disponible';
    END IF;
    v_contract_end := v_contract_end_raw::date;
    IF v_contract_end < (pg_catalog.now() AT TIME ZONE 'America/Guadeloupe')::date THEN
      RAISE EXCEPTION 'Logement non disponible';
    END IF;
  END IF;

  SELECT COALESCE(
    pg_catalog.jsonb_agg(x.item),
    '[]'::jsonb
  )
  INTO v_ranges
  FROM (
    SELECT pg_catalog.jsonb_build_object(
      'start', b.data->>'checkin',
      'end', b.data->>'checkout',
      'kind', 'booking'
    ) AS item
    FROM public.bookings b
    WHERE b.user_id = v_owner
      AND b.deleted = false
      AND b.data->>'apartmentId' = v_apartment
      AND b.data->>'status' IN ('indisponible','option','arrhes','paye')
      AND NULLIF(b.data->>'checkin','') IS NOT NULL
      AND NULLIF(b.data->>'checkout','') IS NOT NULL
      AND (b.data->>'checkin')::date < p_to
      AND (b.data->>'checkout')::date > p_from

    UNION ALL

    SELECT pg_catalog.jsonb_build_object(
      'start', r.checkin::text,
      'end', r.checkout::text,
      'kind', 'request'
    ) AS item
    FROM public.public_booking_requests r
    WHERE r.owner_user_id = v_owner
      AND r.apartment_id = v_apartment
      AND r.status = 'pending'
      AND r.expires_at > pg_catalog.now()
      AND r.checkin < p_to
      AND r.checkout > p_from
  ) x;

  RETURN pg_catalog.jsonb_build_object('ranges', v_ranges);
END;
$function$;

-- Persistent, privacy-preserving rate limit for public availability checks.
CREATE TABLE IF NOT EXISTS public.public_listing_availability_rate_limits (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ip_hash text NOT NULL,
  listing_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

CREATE INDEX IF NOT EXISTS public_listing_availability_rate_limits_lookup_idx
  ON public.public_listing_availability_rate_limits (ip_hash, listing_id, created_at);

ALTER TABLE public.public_listing_availability_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.public_listing_availability_rate_limits FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_public_listing_availability_rate_limit(
  p_ip_hash text,
  p_listing_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_recent integer;
  v_daily integer;
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' OR p_listing_id IS NULL THEN
    RAISE EXCEPTION 'Paramètres de limitation invalides';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_ip_hash || ':' || p_listing_id::text, 456789)
  );

  DELETE FROM public.public_listing_availability_rate_limits
  WHERE created_at < pg_catalog.now() - interval '24 hours';

  SELECT count(*) INTO v_recent
  FROM public.public_listing_availability_rate_limits
  WHERE ip_hash = p_ip_hash
    AND listing_id = p_listing_id
    AND created_at > pg_catalog.now() - interval '15 minutes';

  SELECT count(*) INTO v_daily
  FROM public.public_listing_availability_rate_limits
  WHERE ip_hash = p_ip_hash
    AND listing_id = p_listing_id
    AND created_at > pg_catalog.now() - interval '24 hours';

  IF v_recent >= 60 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', 900,
      'reason', 'short_window'
    );
  END IF;

  IF v_daily >= 500 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'retry_after_seconds', 86400,
      'reason', 'daily_limit'
    );
  END IF;

  INSERT INTO public.public_listing_availability_rate_limits (ip_hash, listing_id)
  VALUES (p_ip_hash, p_listing_id);

  RETURN pg_catalog.jsonb_build_object(
    'allowed', true,
    'remaining_15m', 59 - v_recent,
    'remaining_24h', 499 - v_daily
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.consume_public_listing_availability_rate_limit(text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_public_listing_availability_rate_limit(text, uuid)
  TO service_role;

-- SECURITY DEFINER helper avoids an RLS cycle between apartments and public_listings.
CREATE OR REPLACE FUNCTION private.is_public_listing_active(
  target_user_id uuid,
  target_apartment_id text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.apartments a
    WHERE a.user_id = target_user_id
      AND a.id = target_apartment_id
      AND a.deleted = false
      AND CASE
        WHEN NULLIF(pg_catalog.btrim(a.public_contract_end_date), '') IS NULL THEN true
        WHEN pg_catalog.char_length(a.public_contract_end_date) = 10
          AND a.public_contract_end_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}'
          THEN a.public_contract_end_date::date >= (pg_catalog.now() AT TIME ZONE 'America/Guadeloupe')::date
        ELSE false
      END
  );
$function$;

REVOKE ALL ON FUNCTION private.is_public_listing_active(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_public_listing_active(uuid, text) TO anon, authenticated, service_role;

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
  AND private.is_public_listing_active(user_id, apartment_id)
);

-- Site creation is also a management action and requires an approved account.
DROP POLICY IF EXISTS "Owners create own site settings" ON public.public_owner_sites;
CREATE POLICY "Owners create own site settings"
ON public.public_owner_sites
FOR INSERT
TO authenticated
WITH CHECK (
  user_id = (SELECT auth.uid())
  AND private.is_user_approved(user_id)
);

-- A paused owner cannot manage listings or reviews through direct table access.
DROP POLICY IF EXISTS "Owners and admins manage own public listings" ON public.public_listings;
CREATE POLICY "Owners and admins manage own public listings"
ON public.public_listings
FOR ALL
TO authenticated
USING (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
)
WITH CHECK (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "Anon can read published reviews on public listings" ON public.guest_reviews;
CREATE POLICY "Anon can read published reviews on public listings"
ON public.guest_reviews
FOR SELECT
TO anon
USING (
  is_published = true
  AND listing_id IN (
    SELECT l.id
    FROM public.public_listings l
    WHERE l.is_published = true
  )
);

DROP POLICY IF EXISTS "Owners manage their own guest reviews" ON public.guest_reviews;
CREATE POLICY "Owners manage their own guest reviews"
ON public.guest_reviews
FOR ALL
TO authenticated
USING (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
)
WITH CHECK (
  (SELECT private.is_admin())
  OR (
    user_id = (SELECT auth.uid())
    AND private.is_user_approved(user_id)
    AND EXISTS (
      SELECT 1
      FROM public.public_listings l
      WHERE l.id = guest_reviews.listing_id
        AND l.user_id = (SELECT auth.uid())
    )
  )
);

-- Gate both the current private bucket and the legacy bucket without deleting any files.
DROP POLICY IF EXISTS "Site owners can upload their own site images" ON storage.objects;
CREATE POLICY "Site owners can upload their own site images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'site-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND private.is_user_approved((SELECT auth.uid()))
);

DROP POLICY IF EXISTS "site images private owner delete" ON storage.objects;
CREATE POLICY "site images private owner delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "site images private owner read" ON storage.objects;
CREATE POLICY "site images private owner read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "site images private owner update" ON storage.objects;
CREATE POLICY "site images private owner update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
)
WITH CHECK (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "site images private owner upload" ON storage.objects;
CREATE POLICY "site images private owner upload"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

COMMIT;

          THEN a.public_contract_end_date::date >= (pg_catalog.now() AT TIME ZONE 'America/Guadeloupe')::date
        ELSE false
      END
  );
$function$;

REVOKE ALL ON FUNCTION private.is_public_listing_active(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_public_listing_active(uuid, text) TO anon, authenticated, service_role;

-- Published listings are visible only while the owner, site, property and contract are valid.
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
  AND EXISTS (
    SELECT 1
    FROM public.apartments a
    WHERE a.user_id = public_listings.user_id
      AND a.id = public_listings.apartment_id
      AND a.deleted = false
      AND CASE
        WHEN NULLIF(pg_catalog.btrim(a.public_contract_end_date), '') IS NULL THEN true
        WHEN a.public_contract_end_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
          THEN a.public_contract_end_date::date >= (pg_catalog.now() AT TIME ZONE 'America/Guadeloupe')::date
        ELSE false
      END
  )
);

-- A paused owner cannot manage listings or reviews through direct table access.
DROP POLICY IF EXISTS "Owners and admins manage own public listings" ON public.public_listings;
CREATE POLICY "Owners and admins manage own public listings"
ON public.public_listings
FOR ALL
TO authenticated
USING (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
)
WITH CHECK (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "Anon can read published reviews on public listings" ON public.guest_reviews;
CREATE POLICY "Anon can read published reviews on public listings"
ON public.guest_reviews
FOR SELECT
TO anon
USING (
  is_published = true
  AND listing_id IN (
    SELECT l.id
    FROM public.public_listings l
    WHERE l.is_published = true
  )
);

DROP POLICY IF EXISTS "Owners manage their own guest reviews" ON public.guest_reviews;
CREATE POLICY "Owners manage their own guest reviews"
ON public.guest_reviews
FOR ALL
TO authenticated
USING (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
)
WITH CHECK (
  (SELECT private.is_admin())
  OR (
    user_id = (SELECT auth.uid())
    AND private.is_user_approved(user_id)
    AND EXISTS (
      SELECT 1
      FROM public.public_listings l
      WHERE l.id = guest_reviews.listing_id
        AND l.user_id = (SELECT auth.uid())
    )
  )
);

-- Gate both the current private bucket and the legacy bucket without deleting any files.
DROP POLICY IF EXISTS "Site owners can upload their own site images" ON storage.objects;
CREATE POLICY "Site owners can upload their own site images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'site-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
  AND private.is_user_approved((SELECT auth.uid()))
);

DROP POLICY IF EXISTS "site images private owner delete" ON storage.objects;
CREATE POLICY "site images private owner delete"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "site images private owner read" ON storage.objects;
CREATE POLICY "site images private owner read"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "site images private owner update" ON storage.objects;
CREATE POLICY "site images private owner update"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
)
WITH CHECK (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "site images private owner upload" ON storage.objects;
CREATE POLICY "site images private owner upload"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  (bucket_id = 'site-images-private'
    AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
    AND private.is_user_approved((SELECT auth.uid())))
  OR (SELECT private.is_admin())
);

COMMIT;
