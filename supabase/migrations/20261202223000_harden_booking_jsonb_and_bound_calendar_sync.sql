-- Harden JSONB booking dates, accelerate availability lookups, and bound calendar sync work.
CREATE OR REPLACE FUNCTION public.try_parse_iso_date(p_value text)
RETURNS date
LANGUAGE plpgsql
IMMUTABLE
STRICT
PARALLEL SAFE
SET search_path TO ''
AS $function$
BEGIN
  IF p_value !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN
    RETURN NULL;
  END IF;
  RETURN pg_catalog.make_date(
    pg_catalog.substring(p_value, 1, 4)::integer,
    pg_catalog.substring(p_value, 6, 2)::integer,
    pg_catalog.substring(p_value, 9, 2)::integer
  );
EXCEPTION WHEN OTHERS THEN
  RETURN NULL;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.try_parse_iso_date(text) TO PUBLIC;

ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_data_shape_and_dates_check
  CHECK (
    pg_catalog.jsonb_typeof(data) = 'object'
    AND (
      NULLIF(data->>'checkin', '') IS NULL
      OR public.try_parse_iso_date(data->>'checkin') IS NOT NULL
    )
    AND (
      NULLIF(data->>'checkout', '') IS NULL
      OR public.try_parse_iso_date(data->>'checkout') IS NOT NULL
    )
  ) NOT VALID;
ALTER TABLE public.bookings VALIDATE CONSTRAINT bookings_data_shape_and_dates_check;

CREATE INDEX IF NOT EXISTS bookings_public_availability_idx
  ON public.bookings (
    user_id,
    (data->>'apartmentId'),
    (data->>'status'),
    (public.try_parse_iso_date(data->>'checkin')),
    (public.try_parse_iso_date(data->>'checkout'))
  )
  WHERE deleted = false;

CREATE OR REPLACE FUNCTION public.get_public_listing_availability(
  p_listing_id uuid,
  p_from date,
  p_to date
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO ''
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

  SELECT l.user_id, l.apartment_id, s.site_enabled,
    EXISTS (SELECT 1 FROM public.user_profiles p WHERE p.user_id = l.user_id AND p.status = 'approved'),
    a.deleted, NULLIF(pg_catalog.btrim(a.public_contract_end_date), '')
  INTO v_owner, v_apartment, v_site_enabled, v_owner_approved, v_apartment_deleted, v_contract_end_raw
  FROM public.public_listings l
  JOIN public.public_owner_sites s ON s.user_id = l.user_id AND s.site_slug = l.site_slug
  JOIN public.apartments a ON a.user_id = l.user_id AND a.id = l.apartment_id
  WHERE l.id = p_listing_id AND l.is_published = true;

  IF v_owner IS NULL OR v_site_enabled IS DISTINCT FROM true
     OR v_owner_approved IS DISTINCT FROM true
     OR v_apartment_deleted IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Logement non disponible';
  END IF;

  IF v_contract_end_raw IS NOT NULL THEN
    v_contract_end := public.try_parse_iso_date(v_contract_end_raw);
    IF v_contract_end IS NULL
       OR v_contract_end < (pg_catalog.now() AT TIME ZONE 'America/Guadeloupe')::date THEN
      RAISE EXCEPTION 'Logement non disponible';
    END IF;
  END IF;

  SELECT COALESCE(pg_catalog.jsonb_agg(x.item), '[]'::jsonb)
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
      AND public.try_parse_iso_date(b.data->>'checkin') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkout') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkin') < p_to
      AND public.try_parse_iso_date(b.data->>'checkout') > p_from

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

CREATE OR REPLACE FUNCTION public.create_public_booking_request(
  p_listing_id uuid,
  p_guest_name text,
  p_guest_email text,
  p_guest_phone text,
  p_checkin date,
  p_checkout date,
  p_adults integer DEFAULT 1,
  p_children integer DEFAULT 0,
  p_babies integer DEFAULT 0,
  p_message text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_owner uuid; v_apartment text; v_site_slug text; v_site_enabled boolean;
  v_owner_account_approved boolean; v_max_guests integer;
  v_min_notice_days integer := 0; v_min_nights integer := 1; v_max_nights integer;
  v_contract_end_raw text; v_contract_end date; v_nights integer;
  v_email text := lower(trim(coalesce(p_guest_email, '')));
  v_phone text := trim(coalesce(p_guest_phone, '')); v_request_id uuid;
BEGIN
  IF p_checkin IS NULL OR p_checkout IS NULL OR p_checkout <= p_checkin THEN
    RAISE EXCEPTION 'Dates de séjour invalides';
  END IF;
  IF length(trim(coalesce(p_guest_name,''))) < 2 THEN
    RAISE EXCEPTION 'Nom valide obligatoire';
  END IF;
  IF v_email = '' AND v_phone = '' THEN
    RAISE EXCEPTION 'Une adresse e-mail ou un numéro de téléphone est obligatoire';
  END IF;
  IF v_email <> '' AND (length(v_email) < 5 OR v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') THEN
    RAISE EXCEPTION 'Adresse e-mail invalide';
  END IF;
  IF v_phone <> '' AND length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 6 THEN
    RAISE EXCEPTION 'Numéro de téléphone invalide';
  END IF;
  IF coalesce(p_adults,0) < 1 OR coalesce(p_children,0) < 0 OR coalesce(p_babies,0) < 0 THEN
    RAISE EXCEPTION 'Nombre de voyageurs invalide';
  END IF;

  SELECT l.user_id, l.apartment_id, l.site_slug, s.site_enabled,
    EXISTS (SELECT 1 FROM public.user_profiles up WHERE up.user_id = l.user_id AND up.status = 'approved'),
    l.max_guests, l.min_notice_days, l.min_nights, l.max_nights,
    NULLIF(a.data->>'contractEndDate','')
  INTO v_owner, v_apartment, v_site_slug, v_site_enabled, v_owner_account_approved,
       v_max_guests, v_min_notice_days, v_min_nights, v_max_nights, v_contract_end_raw
  FROM public.public_listings l
  JOIN public.public_owner_sites s ON s.user_id = l.user_id AND s.site_slug = l.site_slug
  JOIN public.apartments a ON a.user_id = l.user_id AND a.id = l.apartment_id AND a.deleted = false
  WHERE l.id = p_listing_id AND l.is_published = true;

  IF v_owner IS NULL OR v_site_enabled IS DISTINCT FROM true OR v_owner_account_approved IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Ce logement ne reçoit pas de demandes actuellement';
  END IF;

  IF v_contract_end_raw IS NOT NULL THEN
    v_contract_end := public.try_parse_iso_date(v_contract_end_raw);
    IF v_contract_end IS NULL THEN
      RAISE EXCEPTION 'La date de fin du contrat du logement est invalide';
    END IF;
    IF v_contract_end < (now() AT TIME ZONE 'America/Guadeloupe')::date OR p_checkout > v_contract_end THEN
      RAISE EXCEPTION 'Le contrat de gestion de ce logement est terminé ou ne couvre pas les dates demandées';
    END IF;
  END IF;

  v_min_notice_days := greatest(0, coalesce(v_min_notice_days, 0));
  v_min_nights := greatest(1, coalesce(v_min_nights, 1));
  v_nights := p_checkout - p_checkin;
  IF p_checkin < (now() AT TIME ZONE 'America/Guadeloupe')::date + v_min_notice_days THEN
    RAISE EXCEPTION 'Ce logement doit être réservé au moins % jour(s) avant l’arrivée', v_min_notice_days;
  END IF;
  IF v_nights < v_min_nights THEN RAISE EXCEPTION 'La durée minimale de séjour est de % nuit(s)', v_min_nights; END IF;
  IF v_max_nights IS NOT NULL AND v_nights > v_max_nights THEN RAISE EXCEPTION 'La durée maximale de séjour est de % nuit(s)', v_max_nights; END IF;
  IF v_max_guests IS NOT NULL AND v_max_guests > 0 AND
    (coalesce(p_adults,0)+coalesce(p_children,0)+coalesce(p_babies,0)) > v_max_guests THEN
    RAISE EXCEPTION 'Le nombre total de voyageurs dépasse la capacité maximale de ce logement';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(v_owner::text || ':' || v_apartment, 0));
  UPDATE public.public_booking_requests SET status='expired', updated_at=now()
   WHERE owner_user_id=v_owner AND apartment_id=v_apartment AND status='pending' AND expires_at<=now();

  IF EXISTS (
    SELECT 1 FROM public.bookings b WHERE b.user_id=v_owner AND b.deleted=false
      AND b.data->>'apartmentId'=v_apartment
      AND b.data->>'status' IN ('indisponible','option','arrhes','paye')
      AND public.try_parse_iso_date(b.data->>'checkin') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkout') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkin') < p_checkout
      AND public.try_parse_iso_date(b.data->>'checkout') > p_checkin
  ) THEN
    RAISE EXCEPTION 'Ces dates ne sont plus disponibles';
  END IF;

  INSERT INTO public.public_booking_requests (
    owner_user_id, listing_id, apartment_id, site_slug, guest_name, guest_email, guest_phone,
    checkin, checkout, adults, children, babies, message
  ) VALUES (
    v_owner, p_listing_id, v_apartment, v_site_slug, trim(p_guest_name), v_email, v_phone,
    p_checkin, p_checkout, coalesce(p_adults,1), coalesce(p_children,0), coalesce(p_babies,0), trim(coalesce(p_message,''))
  ) RETURNING id INTO v_request_id;
  RETURN jsonb_build_object('ok',true,'request_id',v_request_id,'status','pending');
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_public_booking_overlap()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_apartment text;
  v_checkin date;
  v_checkout date;
  v_is_public boolean;
BEGIN
  IF new.deleted THEN RETURN new; END IF;
  IF pg_catalog.jsonb_typeof(new.data) <> 'object' THEN
    RAISE EXCEPTION 'Données de réservation invalides';
  END IF;
  v_apartment := new.data->>'apartmentId';
  IF v_apartment IS NULL
     OR new.data->>'status' NOT IN ('indisponible','option','arrhes','paye') THEN
    RETURN new;
  END IF;

  v_checkin := public.try_parse_iso_date(new.data->>'checkin');
  v_checkout := public.try_parse_iso_date(new.data->>'checkout');
  IF v_checkin IS NULL OR v_checkout IS NULL OR v_checkout <= v_checkin THEN
    RETURN new;
  END IF;

  v_is_public := coalesce(new.data ? 'publicRequestId', false);
  PERFORM pg_advisory_xact_lock(hashtextextended(new.user_id::text || ':' || v_apartment, 0));

  IF EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.user_id = new.user_id
      AND b.id <> new.id
      AND b.deleted = false
      AND b.data->>'apartmentId' = v_apartment
      AND b.data->>'status' IN ('indisponible','option','arrhes','paye')
      AND public.try_parse_iso_date(b.data->>'checkin') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkout') IS NOT NULL
      AND public.try_parse_iso_date(b.data->>'checkin') < v_checkout
      AND public.try_parse_iso_date(b.data->>'checkout') > v_checkin
      AND (v_is_public OR coalesce(b.data ? 'publicRequestId', false))
  ) THEN
    RAISE EXCEPTION 'Chevauchement avec une réservation du site : ces dates ne peuvent pas être enregistrées.';
  END IF;
  RETURN new;
END;
$function$;

-- O(1) synchronization signature. Row-level changes increment counters; no COUNT(*) scans.
CREATE TABLE private.sync_revision_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  bookings_revision bigint NOT NULL DEFAULT 0,
  apartments_revision bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO private.sync_revision_state(singleton) VALUES (true);
REVOKE ALL ON TABLE private.sync_revision_state FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.bump_sync_revision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF TG_TABLE_NAME = 'bookings' THEN
    UPDATE private.sync_revision_state
      SET bookings_revision = bookings_revision + 1, updated_at = pg_catalog.now()
      WHERE singleton = true;
  ELSE
    UPDATE private.sync_revision_state
      SET apartments_revision = apartments_revision + 1, updated_at = pg_catalog.now()
      WHERE singleton = true;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER bookings_bump_sync_revision
AFTER INSERT OR UPDATE OR DELETE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION private.bump_sync_revision();
CREATE TRIGGER apartments_bump_sync_revision
AFTER INSERT OR UPDATE OR DELETE ON public.apartments
FOR EACH ROW EXECUTE FUNCTION private.bump_sync_revision();

CREATE OR REPLACE FUNCTION public.sync_signature()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT concat_ws('|', bookings_revision::text, apartments_revision::text)
  FROM private.sync_revision_state
  WHERE singleton = true;
$function$;

-- Persistent cursor for bounded hourly iCal batches.
CREATE TABLE private.calendar_sync_cursor (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  last_user_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO private.calendar_sync_cursor(singleton) VALUES (true);
REVOKE ALL ON TABLE private.calendar_sync_cursor FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.claim_calendar_sync_batch(p_limit integer DEFAULT 10)
RETURNS TABLE(user_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_last_user_id uuid;
  v_ids uuid[];
  v_limit integer := greatest(1, least(coalesce(p_limit, 10), 10));
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('calendar_sync_cursor'));
  SELECT last_user_id INTO v_last_user_id
  FROM private.calendar_sync_cursor WHERE singleton = true FOR UPDATE;

  SELECT array_agg(q.user_id ORDER BY q.user_id) INTO v_ids
  FROM (
    SELECT p.user_id FROM public.user_profiles p
    WHERE p.status = 'approved'
      AND (v_last_user_id IS NULL OR p.user_id > v_last_user_id)
    ORDER BY p.user_id LIMIT v_limit
  ) q;

  IF coalesce(pg_catalog.cardinality(v_ids), 0) = 0 THEN
    v_last_user_id := NULL;
    SELECT array_agg(q.user_id ORDER BY q.user_id) INTO v_ids
    FROM (
      SELECT p.user_id FROM public.user_profiles p
      WHERE p.status = 'approved'
      ORDER BY p.user_id LIMIT v_limit
    ) q;
  END IF;

  UPDATE private.calendar_sync_cursor
  SET last_user_id = CASE
      WHEN coalesce(pg_catalog.cardinality(v_ids), 0) = 0 THEN NULL
      ELSE v_ids[pg_catalog.cardinality(v_ids)]
    END,
    updated_at = pg_catalog.now()
  WHERE singleton = true;

  RETURN QUERY SELECT pg_catalog.unnest(coalesce(v_ids, ARRAY[]::uuid[]));
END;
$function$;

REVOKE ALL ON FUNCTION public.claim_calendar_sync_batch(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_calendar_sync_batch(integer) TO service_role;
