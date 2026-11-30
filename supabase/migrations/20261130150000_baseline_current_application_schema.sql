-- Required extensions and application schema.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE SCHEMA IF NOT EXISTS vault;
CREATE SCHEMA IF NOT EXISTS public;
CREATE SCHEMA IF NOT EXISTS private;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS supabase_vault WITH SCHEMA vault;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA extensions;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA private REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
--
-- PostgreSQL database dump
--

\restrict RclrfqSp80WZU4rrulUiOYaajZvEe74aA82IGMfC1aVZTynMCUPYrq3nMHSl4eB

-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.12 (Ubuntu 17.12-1.pgdg26.04+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: private; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS private;


--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: admin_set_user_status(uuid, text); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.admin_set_user_status(target_user_id uuid, new_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.is_admin() then
    raise exception 'Accès administrateur requis';
  end if;
  if new_status not in ('approved','rejected','paused') then
    raise exception 'Statut invalide';
  end if;
  update public.user_profiles
  set status = new_status, updated_at = now()
  where user_id = target_user_id and role = 'user';
  if not found then
    raise exception 'Utilisateur introuvable';
  end if;
end;
$$;


--
-- Name: is_admin(); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.is_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1
    from public.user_profiles
    where user_id = (select auth.uid())
      and role = 'admin'
      and status = 'approved'
  );
$$;


--
-- Name: is_public_listing_active(uuid, text); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.is_public_listing_active(target_user_id uuid, target_apartment_id text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
$$;


--
-- Name: is_user_approved(uuid); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.is_user_approved(target_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles p
    WHERE p.user_id = target_user_id
      AND p.status = 'approved'
  );
$$;


--
-- Name: owner_portal_create_link(text); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.owner_portal_create_link(target_apartment_id text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_email text;
  v_token text;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Compte approuvé requis';
  END IF;

  SELECT nullif(lower(trim(a.data->>'ownerEmail')), '')
    INTO v_email
  FROM public.apartments a
  WHERE a.user_id = auth.uid()
    AND a.id = target_apartment_id
    AND a.deleted = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Logement introuvable';
  END IF;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');

  UPDATE public.owner_access_tokens
     SET revoked_at = now()
   WHERE user_id = auth.uid()
     AND revoked_at IS NULL
     AND (apartment_id = target_apartment_id OR (v_email IS NOT NULL AND owner_email = v_email));

  INSERT INTO public.owner_access_tokens(user_id, apartment_id, owner_email, token_hash)
  VALUES (auth.uid(), target_apartment_id, v_email, extensions.digest(v_token, 'sha256'));

  RETURN v_token;
END;
$$;


--
-- Name: owner_portal_get(text, integer); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.owner_portal_get(target_token text, target_year integer DEFAULT NULL::integer) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
DECLARE
  v_link public.owner_access_tokens%rowtype;
  v_year integer := coalesce(target_year, extract(year from now())::integer);
  v_result jsonb;
BEGIN
  IF target_token IS NULL OR target_token !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Lien invalide ou expiré';
  END IF;

  SELECT * INTO v_link
  FROM public.owner_access_tokens t
  WHERE t.token_hash = extensions.digest(target_token, 'sha256')
    AND t.revoked_at IS NULL
    AND t.expires_at > now()
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lien invalide ou expiré';
  END IF;

  -- Un compte suspendu ne doit plus exposer son portail propriétaire public.
  IF NOT EXISTS (
    SELECT 1 FROM public.user_profiles p
    WHERE p.user_id = v_link.user_id AND p.status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Lien invalide ou expiré';
  END IF;

  IF v_link.rate_window_started_at <= now() - interval '1 minute' THEN
    UPDATE public.owner_access_tokens
       SET rate_window_started_at = now(), rate_window_count = 1
     WHERE id = v_link.id;
  ELSIF v_link.rate_window_count >= 60 THEN
    RAISE EXCEPTION 'Trop de requêtes. Merci de réessayer dans une minute.';
  ELSE
    UPDATE public.owner_access_tokens
       SET rate_window_count = rate_window_count + 1
     WHERE id = v_link.id;
  END IF;

  SELECT jsonb_build_object(
    'year', v_year,
    'apartments', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'name', coalesce(a.data->>'name', 'Logement'),
        'propertyType', a.data->>'propertyType',
        'propertyAddress', a.data->>'propertyAddress',
        'bookings', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', b.id,
            'checkin', b.data->>'checkin',
            'checkout', b.data->>'checkout',
            'status', b.data->>'status',
            'source', b.data->>'source',
            'adults', coalesce(nullif(b.data->>'adults','')::integer,0),
            'children', coalesce(nullif(b.data->>'children','')::integer,0),
            'total', coalesce(nullif(b.data->>'total','')::numeric,0),
            'pricePerNight', coalesce(nullif(b.data->>'pricePerNight','')::numeric,0),
            'commissionAmount', nullif(b.data->>'commissionAmount','')::numeric,
            'commissionPercent', nullif(b.data->>'commissionPercent','')::numeric
          ) ORDER BY b.data->>'checkin')
          FROM public.bookings b
          WHERE b.user_id = v_link.user_id
            AND b.deleted = false
            AND b.data->>'apartmentId' = a.id
            AND coalesce(b.data->>'checkin','') < ((v_year + 1)::text || '-01-01')
            AND coalesce(b.data->>'checkout','') >= (v_year::text || '-01-01')
        ), '[]'::jsonb)
      ) ORDER BY a.data->>'name')
      FROM public.apartments a
      WHERE a.user_id = v_link.user_id
        AND a.deleted = false
        AND (
          (v_link.owner_email IS NOT NULL
           AND lower(trim(coalesce(a.data->>'ownerEmail',''))) = v_link.owner_email)
          OR
          (v_link.owner_email IS NULL AND a.id = v_link.apartment_id)
        )
    ), '[]'::jsonb)
  ) INTO v_result;

  IF jsonb_array_length(v_result->'apartments') = 0 THEN
    RAISE EXCEPTION 'Aucun logement associé à ce lien';
  END IF;

  RETURN v_result;
END;
$_$;


--
-- Name: owner_portal_revoke_link(text); Type: FUNCTION; Schema: private; Owner: -
--

CREATE FUNCTION private.owner_portal_revoke_link(target_apartment_id text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_email text;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Compte approuvé requis';
  END IF;

  SELECT NULLIF(LOWER(TRIM(a.data->>'ownerEmail')), '')
    INTO v_email
  FROM public.apartments a
  WHERE a.user_id = auth.uid()
    AND a.id = target_apartment_id
    AND a.deleted = false;

  UPDATE public.owner_access_tokens
     SET revoked_at = now()
   WHERE user_id = auth.uid()
     AND revoked_at IS NULL
     AND (
       apartment_id = target_apartment_id
       OR (v_email IS NOT NULL AND owner_email = v_email)
     );
END;
$$;


--
-- Name: admin_set_user_status(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_user_status(target_user_id uuid, new_status text) RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  SELECT private.admin_set_user_status(target_user_id, new_status);
$$;


--
-- Name: consume_public_booking_rate_limit(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consume_public_booking_rate_limit(p_ip_hash text, p_listing_id uuid) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_recent integer;
  v_daily integer;
begin
  if p_ip_hash is null or length(p_ip_hash) < 32 or p_listing_id is null then
    raise exception 'Paramètres de limitation invalides';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash || ':' || p_listing_id::text, 918273));

  delete from public.public_booking_rate_limits
   where created_at < now() - interval '24 hours';

  select count(*) into v_recent
    from public.public_booking_rate_limits
   where ip_hash = p_ip_hash and listing_id = p_listing_id
     and created_at > now() - interval '15 minutes';

  select count(*) into v_daily
    from public.public_booking_rate_limits
   where ip_hash = p_ip_hash and listing_id = p_listing_id
     and created_at > now() - interval '24 hours';

  if v_recent >= 10 then
    return jsonb_build_object('allowed', false, 'retry_after_seconds', 900, 'reason', 'short_window');
  end if;
  if v_daily >= 30 then
    return jsonb_build_object('allowed', false, 'retry_after_seconds', 86400, 'reason', 'daily_limit');
  end if;

  insert into public.public_booking_rate_limits(ip_hash, listing_id)
  values (p_ip_hash, p_listing_id);

  return jsonb_build_object('allowed', true, 'remaining_15m', 9 - v_recent, 'remaining_24h', 29 - v_daily);
end;
$$;


--
-- Name: consume_public_listing_availability_rate_limit(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consume_public_listing_availability_rate_limit(p_ip_hash text, p_listing_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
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
$_$;


--
-- Name: consume_voice_assistant_rate_limit_for_user(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consume_voice_assistant_rate_limit_for_user(p_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  v_user_id uuid := p_user_id;
  v_recent integer;
  v_daily integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Identifiant utilisateur requis';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_user_id::text, 987654)
  );

  DELETE FROM private.voice_assistant_rate_limits
  WHERE user_id = v_user_id
    AND created_at < pg_catalog.now() - interval '24 hours';

  SELECT count(*) INTO v_recent
  FROM private.voice_assistant_rate_limits
  WHERE user_id = v_user_id
    AND created_at > pg_catalog.now() - interval '15 minutes';

  SELECT count(*) INTO v_daily
  FROM private.voice_assistant_rate_limits
  WHERE user_id = v_user_id
    AND created_at > pg_catalog.now() - interval '24 hours';

  IF v_recent >= 30 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'short_window',
      'retry_after_seconds', 900
    );
  END IF;

  IF v_daily >= 200 THEN
    RETURN pg_catalog.jsonb_build_object(
      'allowed', false,
      'reason', 'daily_limit',
      'retry_after_seconds', 86400
    );
  END IF;

  INSERT INTO private.voice_assistant_rate_limits (user_id)
  VALUES (v_user_id);

  RETURN pg_catalog.jsonb_build_object(
    'allowed', true,
    'remaining_15m', 29 - v_recent,
    'remaining_24h', 199 - v_daily
  );
END;
$$;


--
-- Name: create_public_booking_request(uuid, text, text, text, date, date, integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_public_booking_request(p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer DEFAULT 1, p_children integer DEFAULT 0, p_babies integer DEFAULT 0, p_message text DEFAULT ''::text) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $_$
declare
  v_owner uuid; v_apartment text; v_site_slug text; v_site_enabled boolean;
  v_owner_account_approved boolean; v_max_guests integer;
  v_min_notice_days integer := 0; v_min_nights integer := 1; v_max_nights integer;
  v_contract_end_raw text; v_contract_end date; v_nights integer;
  v_email text := lower(trim(coalesce(p_guest_email, '')));
  v_phone text := trim(coalesce(p_guest_phone, '')); v_request_id uuid;
begin
  if p_checkin is null or p_checkout is null or p_checkout <= p_checkin then
    raise exception 'Dates de séjour invalides';
  end if;
  if length(trim(coalesce(p_guest_name,''))) < 2 then
    raise exception 'Nom valide obligatoire';
  end if;
  if v_email = '' and v_phone = '' then
    raise exception 'Une adresse e-mail ou un numéro de téléphone est obligatoire';
  end if;
  if v_email <> '' and (length(v_email) < 5 or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$') then
    raise exception 'Adresse e-mail invalide';
  end if;
  if v_phone <> '' and length(regexp_replace(v_phone, '[^0-9]', '', 'g')) < 6 then
    raise exception 'Numéro de téléphone invalide';
  end if;
  if coalesce(p_adults,0) < 1 or coalesce(p_children,0) < 0 or coalesce(p_babies,0) < 0 then
    raise exception 'Nombre de voyageurs invalide';
  end if;
  select l.user_id, l.apartment_id, l.site_slug, s.site_enabled,
         exists (select 1 from public.user_profiles up where up.user_id = l.user_id and up.status = 'approved'),
         l.max_guests, l.min_notice_days, l.min_nights, l.max_nights, nullif(a.data->>'contractEndDate','')
    into v_owner, v_apartment, v_site_slug, v_site_enabled, v_owner_account_approved,
         v_max_guests, v_min_notice_days, v_min_nights, v_max_nights, v_contract_end_raw
  from public.public_listings l
  join public.public_owner_sites s on s.user_id = l.user_id and s.site_slug = l.site_slug
  join public.apartments a on a.user_id = l.user_id and a.id = l.apartment_id and a.deleted = false
  where l.id = p_listing_id and l.is_published = true;
  if v_owner is null or v_site_enabled is distinct from true or v_owner_account_approved is distinct from true then
    raise exception 'Ce logement ne reçoit pas de demandes actuellement';
  end if;
  if v_contract_end_raw is not null then
    if v_contract_end_raw !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'La date de fin du contrat du logement est invalide'; end if;
    v_contract_end := v_contract_end_raw::date;
    if v_contract_end < (now() at time zone 'America/Guadeloupe')::date or p_checkout > v_contract_end then
      raise exception 'Le contrat de gestion de ce logement est terminé ou ne couvre pas les dates demandées';
    end if;
  end if;
  v_min_notice_days := greatest(0, coalesce(v_min_notice_days, 0));
  v_min_nights := greatest(1, coalesce(v_min_nights, 1));
  v_nights := p_checkout - p_checkin;
  if p_checkin < (now() at time zone 'America/Guadeloupe')::date + v_min_notice_days then
    raise exception 'Ce logement doit être réservé au moins % jour(s) avant l’arrivée', v_min_notice_days;
  end if;
  if v_nights < v_min_nights then raise exception 'La durée minimale de séjour est de % nuit(s)', v_min_nights; end if;
  if v_max_nights is not null and v_nights > v_max_nights then raise exception 'La durée maximale de séjour est de % nuit(s)', v_max_nights; end if;
  if v_max_guests is not null and v_max_guests > 0 and
    (coalesce(p_adults,0)+coalesce(p_children,0)+coalesce(p_babies,0)) > v_max_guests then
    raise exception 'Le nombre total de voyageurs dépasse la capacité maximale de ce logement';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text || ':' || v_apartment, 0));
  update public.public_booking_requests set status='expired', updated_at=now()
   where owner_user_id=v_owner and apartment_id=v_apartment and status='pending' and expires_at<=now();
  if exists (
    select 1 from public.bookings b where b.user_id=v_owner and b.deleted=false
      and b.data->>'apartmentId'=v_apartment and b.data->>'status' in ('indisponible','option','arrhes','paye')
      and nullif(b.data->>'checkin','') is not null and nullif(b.data->>'checkout','') is not null
      and (b.data->>'checkin')::date < p_checkout and (b.data->>'checkout')::date > p_checkin
  ) then raise exception 'Ces dates ne sont plus disponibles'; end if;
  -- Les demandes pending ne constituent pas une réservation et ne bloquent donc pas les dates.
  insert into public.public_booking_requests (
    owner_user_id, listing_id, apartment_id, site_slug, guest_name, guest_email, guest_phone,
    checkin, checkout, adults, children, babies, message
  ) values (
    v_owner, p_listing_id, v_apartment, v_site_slug, trim(p_guest_name), v_email, v_phone,
    p_checkin, p_checkout, coalesce(p_adults,1), coalesce(p_children,0), coalesce(p_babies,0), trim(coalesce(p_message,''))
  ) returning id into v_request_id;
  return jsonb_build_object('ok',true,'request_id',v_request_id,'status','pending');
end;
$_$;


--
-- Name: decide_public_booking_request(uuid, uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.decide_public_booking_request(p_request_id uuid, p_actor_user_id uuid, p_action text, p_decision_note text DEFAULT ''::text) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $_$
declare
  v_request public.public_booking_requests%rowtype;
  v_booking_id text;
begin
  if p_action not in ('accept','reject') then
    raise exception 'Décision invalide';
  end if;

  select * into v_request
  from public.public_booking_requests
  where id = p_request_id
    and owner_user_id = p_actor_user_id
  for update;

  if not found then
    raise exception 'Demande introuvable ou accès non autorisé';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_request.owner_user_id::text || ':' || v_request.apartment_id, 0));

  if v_request.status <> 'pending' then
    raise exception 'Cette demande a déjà été traitée';
  end if;

  if v_request.expires_at <= now() then
    update public.public_booking_requests
       set status = 'expired', updated_at = now()
     where id = p_request_id;
    return jsonb_build_object('ok', false, 'status', 'expired', 'message', 'Cette demande a expiré');
  end if;

  if p_action = 'reject' then
    update public.public_booking_requests
       set status = 'rejected',
           decision_note = trim(coalesce(p_decision_note,'')),
           decided_at = now(),
           updated_at = now()
     where id = p_request_id;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  if exists (
    select 1
    from public.bookings b
    where b.user_id = v_request.owner_user_id
      and b.deleted = false
      and b.data->>'apartmentId' = v_request.apartment_id
      and b.data->>'status' in ('indisponible','option','arrhes','paye')
      and coalesce(b.data->>'checkin','') ~ '^\d{4}-\d{2}-\d{2}$'
      and coalesce(b.data->>'checkout','') ~ '^\d{4}-\d{2}-\d{2}$'
      and (b.data->>'checkin')::date < v_request.checkout
      and (b.data->>'checkout')::date > v_request.checkin
  ) then
    raise exception 'Les dates ont été prises depuis la demande. La réservation n’a pas été créée.';
  end if;

  v_booking_id := gen_random_uuid()::text;

  insert into public.bookings (user_id, id, data, deleted, updated_at)
  values (
    v_request.owner_user_id,
    v_booking_id,
    jsonb_build_object(
      'id', v_booking_id,
      'apartmentId', v_request.apartment_id,
      'client', v_request.guest_name,
      'phone', v_request.guest_phone,
      'checkin', v_request.checkin::text,
      'checkout', v_request.checkout::text,
      'adults', v_request.adults,
      'children', v_request.children,
      'babies', v_request.babies,
      'status', 'option',
      'source', 'direct',
      'publicRequestId', v_request.id::text,
      'notes', concat('Demande acceptée depuis le site ', v_request.site_slug,
                      '. E-mail : ', v_request.guest_email,
                      case when v_request.message <> '' then '. Message : ' || v_request.message else '' end),
      'total', null,
      'pricePerNight', null
    ),
    false,
    now()
  );

  update public.public_booking_requests
     set status = 'accepted',
         booking_id = v_booking_id,
         decision_note = trim(coalesce(p_decision_note,'')),
         decided_at = now(),
         updated_at = now()
   where id = p_request_id;

  return jsonb_build_object('ok', true, 'status', 'accepted', 'booking_id', v_booking_id);
end;
$_$;


--
-- Name: delete_apartment_bundle(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_apartment_bundle(target_apartment_id text) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_user_id uuid := auth.uid();
  v_booking_count integer := 0;
  v_agenda_count integer := 0;
  v_personal_agenda_count integer := 0;
  v_request_count integer := 0;
  v_listing_count integer := 0;
  v_token_count integer := 0;
  v_rate_limit_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentification requise.';
  end if;

  if target_apartment_id is null or length(trim(target_apartment_id)) = 0 then
    raise exception 'Logement invalide.';
  end if;

  if not exists (
    select 1 from public.apartments a
    where a.user_id = v_user_id and a.id = target_apartment_id and a.deleted = false
  ) then
    raise exception 'Ce logement est introuvable ou ne vous appartient pas.';
  end if;

  -- Capture listing IDs while ownership and apartment linkage are still present.
  delete from public.public_booking_requests r
  where r.owner_user_id = v_user_id
    and (
      r.apartment_id = target_apartment_id
      or r.listing_id in (
        select l.id from public.public_listings l
        where l.user_id = v_user_id and l.apartment_id = target_apartment_id
      )
    );
  get diagnostics v_request_count = row_count;

  delete from public.public_booking_rate_limits rl
  where rl.listing_id in (
    select l.id from public.public_listings l
    where l.user_id = v_user_id and l.apartment_id = target_apartment_id
  );
  get diagnostics v_rate_limit_count = row_count;

  delete from public.owner_access_tokens t
  where t.user_id = v_user_id and t.apartment_id = target_apartment_id;
  get diagnostics v_token_count = row_count;

  delete from public.agenda_events e
  where e.user_id = v_user_id and e.apartment_id = target_apartment_id;
  get diagnostics v_agenda_count = row_count;

  delete from public.personal_agenda_events e
  where e.user_id = v_user_id
    and (
      e.data ->> 'apartmentId' = target_apartment_id
      or e.data ->> 'apartment_id' = target_apartment_id
    );
  get diagnostics v_personal_agenda_count = row_count;

  delete from public.bookings b
  where b.user_id = v_user_id and b.data ->> 'apartmentId' = target_apartment_id;
  get diagnostics v_booking_count = row_count;

  delete from public.public_listings l
  where l.user_id = v_user_id and l.apartment_id = target_apartment_id;
  get diagnostics v_listing_count = row_count;

  delete from public.apartments a
  where a.user_id = v_user_id and a.id = target_apartment_id;

  return jsonb_build_object(
    'ok', true,
    'bookings_deleted', v_booking_count,
    'agenda_events_deleted', v_agenda_count,
    'personal_agenda_events_deleted', v_personal_agenda_count,
    'booking_requests_deleted', v_request_count,
    'rate_limits_deleted', v_rate_limit_count,
    'listings_deleted', v_listing_count,
    'owner_tokens_deleted', v_token_count
  );
end;
$$;


--
-- Name: get_public_listing_availability(uuid, date, date); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_public_listing_availability(p_listing_id uuid, p_from date, p_to date) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $_$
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
$_$;


--
-- Name: guard_owner_site_admin_fields(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_owner_site_admin_fields() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_admin boolean;
  v_owner_approved boolean;
  v_request_submission boolean := false;
begin
  select exists(
    select 1 from public.user_profiles p
    where p.user_id = auth.uid()
      and p.role = 'admin'
      and p.status = 'approved'
  ) into v_admin;

  if not v_admin then
    select exists(
      select 1 from public.user_profiles p
      where p.user_id = auth.uid()
        and p.status = 'approved'
    ) into v_owner_approved;

    -- Exception strictement limitée au dépôt d'une demande par le propriétaire.
    v_request_submission :=
      old.user_id = auth.uid()
      and v_owner_approved
      and coalesce(old.site_enabled, false) = false
      and coalesce(old.site_review_status, '') in ('draft', 'rejected')
      and new.site_review_status = 'pending'
      and new.site_review_note = 'Demande de création depuis Planning Conciergerie';

    if new.site_enabled is distinct from old.site_enabled then
      if old.user_id is distinct from auth.uid()
         or coalesce(old.site_review_status, '') not in ('draft','approved')
         or not v_owner_approved then
        raise exception 'La publication est possible uniquement après acceptation de la création du site et validation du compte gérant.';
      end if;
    end if;

    if new.site_review_status is distinct from old.site_review_status
       and not v_request_submission then
      raise exception 'Vous pouvez uniquement soumettre votre propre demande de création.';
    end if;

    if new.site_review_note is distinct from old.site_review_note
       and not v_request_submission then
      raise exception 'Seul l’administrateur peut modifier la note de validation.';
    end if;

    if new.custom_domain is distinct from old.custom_domain
       or new.domain_status is distinct from old.domain_status
       or new.domain_note is distinct from old.domain_note then
      raise exception 'Seul l’administrateur peut valider un domaine personnalisé.';
    end if;

    if new.domain_requested is distinct from old.domain_requested then
      new.domain_status := case when btrim(new.domain_requested) = '' then 'none' else 'requested' end;
      new.custom_domain := '';
      new.domain_note := '';
    end if;
  else
    if new.site_enabled is true
       and old.site_enabled is distinct from true
       and not exists(
         select 1 from public.user_profiles p
         where p.user_id = new.user_id and p.status = 'approved'
       ) then
      raise exception 'Le compte propriétaire doit être approuvé avant la publication du site.';
    end if;
  end if;

  return new;
end;
$$;


--
-- Name: guard_public_booking_overlap(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.guard_public_booking_overlap() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $_$
declare
  v_apartment text;
  v_checkin date;
  v_checkout date;
  v_is_public boolean;
begin
  if new.deleted then
    return new;
  end if;

  v_apartment := new.data->>'apartmentId';
  if v_apartment is null
     or new.data->>'status' not in ('indisponible','option','arrhes','paye')
     or coalesce(new.data->>'checkin','') !~ '^\d{4}-\d{2}-\d{2}$'
     or coalesce(new.data->>'checkout','') !~ '^\d{4}-\d{2}-\d{2}$' then
    return new;
  end if;

  v_checkin := (new.data->>'checkin')::date;
  v_checkout := (new.data->>'checkout')::date;
  if v_checkout <= v_checkin then
    return new;
  end if;

  v_is_public := coalesce(new.data ? 'publicRequestId', false);
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || ':' || v_apartment, 0));

  if exists (
    select 1
    from public.bookings b
    where b.user_id = new.user_id
      and b.id <> new.id
      and b.deleted = false
      and b.data->>'apartmentId' = v_apartment
      and b.data->>'status' in ('indisponible','option','arrhes','paye')
      and coalesce(b.data->>'checkin','') ~ '^\d{4}-\d{2}-\d{2}$'
      and coalesce(b.data->>'checkout','') ~ '^\d{4}-\d{2}-\d{2}$'
      and (b.data->>'checkin')::date < v_checkout
      and (b.data->>'checkout')::date > v_checkin
      and (v_is_public or coalesce(b.data ? 'publicRequestId', false))
  ) then
    raise exception 'Chevauchement avec une réservation du site : ces dates ne peuvent pas être enregistrées.';
  end if;

  return new;
end;
$_$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  insert into public.user_profiles (
    user_id,
    email,
    status,
    role
  )
  values (
    new.id,
    new.email,
    'pending',
    'user'
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;


--
-- Name: is_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_admin() RETURNS boolean
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  SELECT private.is_admin();
$$;


--
-- Name: keep_project_active(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.keep_project_active() RETURNS boolean
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  select true;
$$;


--
-- Name: list_manager_public_booking_requests(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.list_manager_public_booking_requests(p_actor_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_result jsonb;
begin
  if p_actor_user_id is null then
    raise exception 'Utilisateur non authentifié';
  end if;

  if not exists (
    select 1
    from public.user_profiles p
    where p.user_id = p_actor_user_id
      and p.status = 'approved'
  ) then
    raise exception 'Compte non autorisé';
  end if;

  update public.public_booking_requests
     set status = 'expired', updated_at = now()
   where owner_user_id = p_actor_user_id
     and status = 'pending'
     and expires_at <= now();

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r.id,
      'listing_id', r.listing_id,
      'apartment_id', r.apartment_id,
      'site_slug', r.site_slug,
      'listing_title', l.title,
      'guest_name', r.guest_name,
      'guest_email', r.guest_email,
      'guest_phone', r.guest_phone,
      'checkin', r.checkin,
      'checkout', r.checkout,
      'adults', r.adults,
      'children', r.children,
      'babies', r.babies,
      'message', r.message,
      'status', r.status,
      'decision_note', r.decision_note,
      'expires_at', r.expires_at,
      'created_at', r.created_at
    ) order by r.created_at desc
  ), '[]'::jsonb)
  into v_result
  from public.public_booking_requests r
  left join public.public_listings l on l.id = r.listing_id
  where r.owner_user_id = p_actor_user_id;

  return v_result;
end;
$$;


--
-- Name: merge_owner_site_texts(text, jsonb, text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.merge_owner_site_texts(p_site_slug text, p_patch jsonb, p_remove_keys text[] DEFAULT ARRAY[]::text[]) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO ''
    AS $$
declare
  v_site_texts jsonb;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_site_slug is null or length(trim(p_site_slug)) = 0 then
    raise exception 'Site slug required' using errcode = '22023';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' then
    raise exception 'Patch must be a JSON object' using errcode = '22023';
  end if;

  update public.public_owner_sites
  set site_texts = (
      (coalesce(site_texts, '{}'::jsonb) - coalesce(p_remove_keys, array[]::text[]))
      || (p_patch - 'element_layouts')
      || case
           when p_patch ? 'element_layouts' then
             jsonb_build_object(
               'element_layouts',
               coalesce(site_texts -> 'element_layouts', '{}'::jsonb)
               || coalesce(p_patch -> 'element_layouts', '{}'::jsonb)
             )
           else '{}'::jsonb
         end
    ),
    updated_at = now()
  where user_id = auth.uid()
    and site_slug = p_site_slug
  returning site_texts into v_site_texts;

  if not found then
    raise exception 'Owned site not found or access denied' using errcode = 'P0002';
  end if;

  return v_site_texts;
end;
$$;


--
-- Name: owner_portal_create_link(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.owner_portal_create_link(target_apartment_id text) RETURNS text
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  SELECT private.owner_portal_create_link(target_apartment_id);
$$;


--
-- Name: owner_portal_get(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.owner_portal_get(target_token text, target_year integer DEFAULT NULL::integer) RETURNS jsonb
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  SELECT private.owner_portal_get(target_token, target_year);
$$;


--
-- Name: owner_portal_revoke_link(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.owner_portal_revoke_link(target_apartment_id text) RETURNS void
    LANGUAGE sql
    SET search_path TO ''
    AS $$
  SELECT private.owner_portal_revoke_link(target_apartment_id);
$$;


--
-- Name: prevent_owner_site_self_activation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prevent_owner_site_self_activation() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
begin
  if new.site_enabled is distinct from old.site_enabled
     and not exists(select 1 from public.user_profiles p where p.user_id=auth.uid() and p.role='admin' and p.status='approved') then
    if old.user_id is distinct from auth.uid()
       or coalesce(old.site_review_status,'') not in ('draft','approved')
       or not exists(select 1 from public.user_profiles p where p.user_id=auth.uid() and p.status='approved') then
      raise exception 'La publication est possible uniquement après acceptation de la création du site et validation du compte gérant.';
    end if;
  end if;
  return new;
end;
$$;


--
-- Name: submit_guest_review_atomic(text, smallint, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_guest_review_atomic(p_token_hash text, p_rating smallint, p_comment text) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_token public.guest_review_tokens%rowtype;
begin
  if p_rating < 1 or p_rating > 5 then return 'invalid_rating'; end if;
  select * into v_token
  from public.guest_review_tokens
  where token_hash = p_token_hash
  for update;
  if not found or v_token.used_at is not null or v_token.expires_at <= now() then
    return 'invalid_or_used';
  end if;
  if exists (
    select 1 from public.guest_reviews
    where user_id = v_token.owner_user_id and booking_id = v_token.booking_id
  ) then
    update public.guest_review_tokens set used_at = now() where id = v_token.id;
    return 'already_reviewed';
  end if;
  insert into public.guest_reviews(
    user_id, listing_id, booking_id, rating, comment, display_name, is_published
  ) values (
    v_token.owner_user_id, v_token.listing_id, v_token.booking_id,
    p_rating, coalesce(p_comment,''), coalesce(nullif(v_token.guest_name,''),'Voyageur'), false
  );
  update public.guest_review_tokens set used_at = now() where id = v_token.id;
  return 'success';
exception when unique_violation then
  return 'already_reviewed';
end;
$$;


--
-- Name: submit_public_booking_request(text, uuid, text, text, text, date, date, integer, integer, integer, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_public_booking_request(p_ip_hash text, p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer DEFAULT 1, p_children integer DEFAULT 0, p_babies integer DEFAULT 0, p_message text DEFAULT ''::text) RETURNS jsonb
    LANGUAGE plpgsql
    SET search_path TO 'public', 'pg_temp'
    AS $$
declare
  v_limit jsonb;
  v_result jsonb;
begin
  v_limit := public.consume_public_booking_rate_limit(p_ip_hash, p_listing_id);
  if coalesce((v_limit->>'allowed')::boolean, false) is not true then
    return jsonb_build_object(
      'rate_limited', true,
      'error', 'Trop de demandes ont été envoyées récemment. Réessaie un peu plus tard.',
      'retry_after_seconds', coalesce((v_limit->>'retry_after_seconds')::integer, 900)
    );
  end if;
  v_result := public.create_public_booking_request(
    p_listing_id, p_guest_name, p_guest_email, p_guest_phone,
    p_checkin, p_checkout, p_adults, p_children, p_babies, p_message
  );
  return v_result;
exception when others then
  return jsonb_build_object('error', sqlerrm);
end;
$$;


--
-- Name: sync_signature(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_signature() RETURNS text
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$
  select concat_ws('|',
    coalesce((select max(updated_at)::text from public.bookings), ''),
    (select count(*) from public.bookings)::text,
    coalesce((select max(updated_at)::text from public.apartments), ''),
    (select count(*) from public.apartments)::text
  );
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: voice_assistant_rate_limits; Type: TABLE; Schema: private; Owner: -
--

CREATE TABLE private.voice_assistant_rate_limits (
    id bigint NOT NULL,
    user_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: voice_assistant_rate_limits_id_seq; Type: SEQUENCE; Schema: private; Owner: -
--

ALTER TABLE private.voice_assistant_rate_limits ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME private.voice_assistant_rate_limits_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: agenda_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.agenda_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid DEFAULT auth.uid() NOT NULL,
    title text NOT NULL,
    description text DEFAULT ''::text,
    category text DEFAULT 'personnel'::text,
    start_at timestamp with time zone NOT NULL,
    end_at timestamp with time zone,
    all_day boolean DEFAULT false,
    apartment_id text,
    location text DEFAULT ''::text,
    reminder_minutes integer,
    completed boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now(),
    CONSTRAINT agenda_valid_dates CHECK (((end_at IS NULL) OR (end_at >= start_at)))
);


--
-- Name: apartments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.apartments (
    user_id uuid DEFAULT auth.uid() NOT NULL,
    id text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    deleted boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    public_contract_end_date text GENERATED ALWAYS AS (NULLIF((data ->> 'contractEndDate'::text), ''::text)) STORED
);


--
-- Name: bookings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bookings (
    user_id uuid DEFAULT auth.uid() NOT NULL,
    id text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    deleted boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: guest_review_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.guest_review_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token_hash text NOT NULL,
    owner_user_id uuid NOT NULL,
    listing_id uuid NOT NULL,
    booking_id text NOT NULL,
    guest_name text DEFAULT 'Voyageur'::text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    used_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: guest_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.guest_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    listing_id uuid NOT NULL,
    rating smallint NOT NULL,
    comment text DEFAULT ''::text NOT NULL,
    display_name text DEFAULT 'Voyageur'::text NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    booking_id text,
    CONSTRAINT guest_reviews_comment_length CHECK ((char_length(comment) <= 2000)),
    CONSTRAINT guest_reviews_display_name_length CHECK ((char_length(display_name) <= 80)),
    CONSTRAINT guest_reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: owner_access_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.owner_access_tokens (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    apartment_id text NOT NULL,
    owner_email text,
    token_hash bytea NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '1 year'::interval) NOT NULL,
    revoked_at timestamp with time zone,
    rate_window_started_at timestamp with time zone DEFAULT now() NOT NULL,
    rate_window_count integer DEFAULT 0 NOT NULL,
    CONSTRAINT owner_access_tokens_rate_window_count_nonnegative CHECK ((rate_window_count >= 0))
);


--
-- Name: personal_agenda_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.personal_agenda_events (
    user_id uuid DEFAULT auth.uid() NOT NULL,
    id text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    deleted boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: public_booking_rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.public_booking_rate_limits (
    id bigint NOT NULL,
    ip_hash text NOT NULL,
    listing_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: public_booking_rate_limits_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.public_booking_rate_limits ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.public_booking_rate_limits_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: public_booking_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.public_booking_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_user_id uuid NOT NULL,
    listing_id uuid NOT NULL,
    apartment_id text NOT NULL,
    site_slug text NOT NULL,
    guest_name text NOT NULL,
    guest_email text NOT NULL,
    guest_phone text DEFAULT ''::text NOT NULL,
    checkin date NOT NULL,
    checkout date NOT NULL,
    adults integer DEFAULT 1 NOT NULL,
    children integer DEFAULT 0 NOT NULL,
    babies integer DEFAULT 0 NOT NULL,
    message text DEFAULT ''::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    booking_id text,
    decision_note text DEFAULT ''::text NOT NULL,
    decided_at timestamp with time zone,
    expires_at timestamp with time zone DEFAULT (now() + '48:00:00'::interval) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT public_booking_requests_dates_check CHECK ((checkout > checkin)),
    CONSTRAINT public_booking_requests_guests_check CHECK (((adults >= 1) AND (children >= 0) AND (babies >= 0))),
    CONSTRAINT public_booking_requests_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'rejected'::text, 'expired'::text])))
);


--
-- Name: public_listings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.public_listings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    apartment_id text NOT NULL,
    title text DEFAULT ''::text NOT NULL,
    summary text DEFAULT ''::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    location text DEFAULT ''::text NOT NULL,
    property_type text DEFAULT ''::text NOT NULL,
    max_guests integer,
    bedroom_count integer,
    bathroom_count integer,
    price_from numeric(10,2),
    currency text DEFAULT 'EUR'::text NOT NULL,
    photo_urls text[] DEFAULT '{}'::text[] NOT NULL,
    amenities text[] DEFAULT '{}'::text[] NOT NULL,
    is_published boolean DEFAULT false NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    site_slug text NOT NULL,
    price_to numeric,
    min_notice_days integer DEFAULT 0 NOT NULL,
    min_nights integer DEFAULT 1 NOT NULL,
    max_nights integer,
    photo_crop jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT public_listings_amenities_size CHECK ((COALESCE(cardinality(amenities), 0) <= 60)),
    CONSTRAINT public_listings_description_length CHECK ((char_length(description) <= 8000)),
    CONSTRAINT public_listings_location_length CHECK ((char_length(location) <= 160)),
    CONSTRAINT public_listings_max_nights_check CHECK (((max_nights IS NULL) OR (((max_nights >= 1) AND (max_nights <= 365)) AND (max_nights >= min_nights)))),
    CONSTRAINT public_listings_min_nights_check CHECK (((min_nights >= 1) AND (min_nights <= 365))),
    CONSTRAINT public_listings_notice_days_check CHECK (((min_notice_days >= 0) AND (min_notice_days <= 365))),
    CONSTRAINT public_listings_photos_size CHECK (((COALESCE(cardinality(photo_urls), 0) <= 40) AND (octet_length(COALESCE(array_to_string(photo_urls, ','::text), ''::text)) <= 20000))),
    CONSTRAINT public_listings_price_range_check CHECK (((price_to IS NULL) OR (price_from IS NULL) OR (price_to >= price_from))),
    CONSTRAINT public_listings_property_type_length CHECK ((char_length(property_type) <= 80)),
    CONSTRAINT public_listings_summary_length CHECK ((char_length(summary) <= 400)),
    CONSTRAINT public_listings_title_length CHECK ((char_length(title) <= 160))
);


--
-- Name: public_guest_reviews; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.public_guest_reviews WITH (security_barrier='true', security_invoker='true') AS
 SELECT r.listing_id,
    r.rating,
    r.comment,
    'Voyageur'::text AS display_name,
    r.created_at
   FROM (public.guest_reviews r
     JOIN public.public_listings l ON ((l.id = r.listing_id)))
  WHERE ((r.is_published = true) AND (l.is_published = true));


--
-- Name: public_listing_availability_rate_limits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.public_listing_availability_rate_limits (
    id bigint NOT NULL,
    ip_hash text NOT NULL,
    listing_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: public_listing_availability_rate_limits_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.public_listing_availability_rate_limits ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.public_listing_availability_rate_limits_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: public_owner_sites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.public_owner_sites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    site_slug text NOT NULL,
    site_name text DEFAULT 'Mon site de vacances'::text NOT NULL,
    tagline text DEFAULT 'Votre séjour en Guadeloupe'::text NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    hero_photo_url text DEFAULT ''::text NOT NULL,
    contact_email text DEFAULT ''::text NOT NULL,
    contact_phone text DEFAULT ''::text NOT NULL,
    whatsapp text DEFAULT ''::text NOT NULL,
    site_enabled boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    site_review_status text DEFAULT 'draft'::text NOT NULL,
    site_review_note text DEFAULT ''::text NOT NULL,
    domain_requested text DEFAULT ''::text NOT NULL,
    custom_domain text DEFAULT ''::text NOT NULL,
    domain_status text DEFAULT 'none'::text NOT NULL,
    domain_note text DEFAULT ''::text NOT NULL,
    site_texts jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT public_owner_sites_contact_length CHECK (((char_length(contact_email) <= 254) AND (char_length(contact_phone) <= 50) AND (char_length(whatsapp) <= 30) AND (char_length(domain_requested) <= 253))),
    CONSTRAINT public_owner_sites_description_length CHECK ((char_length(description) <= 2000)),
    CONSTRAINT public_owner_sites_domain_status_check CHECK ((domain_status = ANY (ARRAY['none'::text, 'requested'::text, 'dns_pending'::text, 'verified'::text, 'rejected'::text]))),
    CONSTRAINT public_owner_sites_name_length CHECK ((char_length(site_name) <= 120)),
    CONSTRAINT public_owner_sites_site_review_status_check CHECK ((site_review_status = ANY (ARRAY['draft'::text, 'pending'::text, 'approved'::text, 'rejected'::text]))),
    CONSTRAINT public_owner_sites_slug_format CHECK ((site_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text)),
    CONSTRAINT public_owner_sites_tagline_length CHECK ((char_length(tagline) <= 200)),
    CONSTRAINT public_owner_sites_texts_size CHECK ((octet_length((site_texts)::text) <= 200000))
);


--
-- Name: public_listings_public; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.public_listings_public WITH (security_invoker='true') AS
 SELECT l.id,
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
   FROM ((public.public_listings l
     JOIN public.public_owner_sites s ON (((s.user_id = l.user_id) AND (s.site_slug = l.site_slug))))
     JOIN public.apartments a ON (((a.user_id = l.user_id) AND (a.id = l.apartment_id))))
  WHERE ((l.is_published = true) AND (s.site_enabled = true) AND (a.deleted = false) AND private.is_user_approved(l.user_id) AND
        CASE
            WHEN (a.public_contract_end_date IS NULL) THEN true
            WHEN (a.public_contract_end_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'::text) THEN ((a.public_contract_end_date)::date >= ((now() AT TIME ZONE 'America/Guadeloupe'::text))::date)
            ELSE false
        END);


--
-- Name: VIEW public_listings_public; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON VIEW public.public_listings_public IS 'Public projection intentionally uses owner privileges to filter against private apartment contract data; do not expose apartments directly to anon.';


--
-- Name: public_owner_sites_public; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.public_owner_sites_public WITH (security_barrier='true', security_invoker='true') AS
 SELECT site_slug,
    site_name,
    tagline,
    description,
    hero_photo_url,
    contact_email,
    contact_phone,
    whatsapp,
    site_texts
   FROM public.public_owner_sites
  WHERE (site_enabled = true);


--
-- Name: saas_alerts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.saas_alerts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category text NOT NULL,
    severity text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    source text NOT NULL,
    title text NOT NULL,
    detail text DEFAULT ''::text NOT NULL,
    fingerprint text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    first_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    occurrence_count integer DEFAULT 1 NOT NULL,
    resolved_at timestamp with time zone,
    resolved_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT saas_alerts_category_check CHECK ((category = ANY (ARRAY['security'::text, 'performance'::text, 'availability'::text, 'billing'::text]))),
    CONSTRAINT saas_alerts_occurrence_count_check CHECK ((occurrence_count > 0)),
    CONSTRAINT saas_alerts_severity_check CHECK ((severity = ANY (ARRAY['info'::text, 'warning'::text, 'critical'::text]))),
    CONSTRAINT saas_alerts_status_check CHECK ((status = ANY (ARRAY['open'::text, 'acknowledged'::text, 'resolved'::text]))),
    CONSTRAINT saas_alerts_title_check CHECK (((char_length(title) >= 3) AND (char_length(title) <= 180)))
);


--
-- Name: TABLE saas_alerts; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.saas_alerts IS 'Security, performance, availability and billing alerts. Admin-only UI access; service role writes monitor events.';


--
-- Name: saas_health_checks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.saas_health_checks (
    id bigint NOT NULL,
    component text NOT NULL,
    status text NOT NULL,
    latency_ms integer,
    details jsonb DEFAULT '{}'::jsonb NOT NULL,
    checked_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT saas_health_checks_latency_ms_check CHECK (((latency_ms IS NULL) OR (latency_ms >= 0))),
    CONSTRAINT saas_health_checks_status_check CHECK ((status = ANY (ARRAY['ok'::text, 'degraded'::text, 'down'::text])))
);


--
-- Name: TABLE saas_health_checks; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.saas_health_checks IS 'Append-only platform health and latency history. Admin-only read; service role writes checks.';


--
-- Name: saas_health_checks_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.saas_health_checks ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.saas_health_checks_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: saas_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.saas_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    monthly_price_cents integer DEFAULT 0 NOT NULL,
    annual_price_cents integer DEFAULT 0 NOT NULL,
    currency text DEFAULT 'EUR'::text NOT NULL,
    max_properties integer,
    max_sites integer,
    features jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT saas_plans_annual_price_cents_check CHECK ((annual_price_cents >= 0)),
    CONSTRAINT saas_plans_code_check CHECK ((code ~ '^[a-z0-9_-]{2,40}$'::text)),
    CONSTRAINT saas_plans_currency_check CHECK ((currency ~ '^[A-Z]{3}$'::text)),
    CONSTRAINT saas_plans_max_properties_check CHECK (((max_properties IS NULL) OR (max_properties >= 0))),
    CONSTRAINT saas_plans_max_sites_check CHECK (((max_sites IS NULL) OR (max_sites >= 0))),
    CONSTRAINT saas_plans_monthly_price_cents_check CHECK ((monthly_price_cents >= 0)),
    CONSTRAINT saas_plans_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 80)))
);


--
-- Name: saas_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.saas_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    plan_id uuid,
    status text DEFAULT 'incomplete'::text NOT NULL,
    billing_provider text DEFAULT 'manual'::text NOT NULL,
    provider_customer_id text,
    provider_subscription_id text,
    current_period_start timestamp with time zone,
    current_period_end timestamp with time zone,
    trial_ends_at timestamp with time zone,
    cancel_at_period_end boolean DEFAULT false NOT NULL,
    canceled_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT saas_subscriptions_billing_provider_check CHECK ((billing_provider = ANY (ARRAY['manual'::text, 'stripe'::text]))),
    CONSTRAINT saas_subscriptions_status_check CHECK ((status = ANY (ARRAY['trialing'::text, 'active'::text, 'past_due'::text, 'canceled'::text, 'incomplete'::text, 'paused'::text])))
);


--
-- Name: TABLE saas_subscriptions; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.saas_subscriptions IS 'SaaS subscription state. Provider webhook/service role owns billing writes; users may read only their own row.';


--
-- Name: saas_usage_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.saas_usage_events (
    id bigint NOT NULL,
    user_id uuid NOT NULL,
    event_type text NOT NULL,
    resource_id text,
    quantity integer DEFAULT 1 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT saas_usage_events_event_type_check CHECK (((char_length(event_type) >= 2) AND (char_length(event_type) <= 80))),
    CONSTRAINT saas_usage_events_quantity_check CHECK ((quantity > 0))
);


--
-- Name: saas_usage_events_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.saas_usage_events ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.saas_usage_events_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: user_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_profiles (
    user_id uuid NOT NULL,
    email text,
    full_name text,
    role text DEFAULT 'user'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_profiles_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'user'::text]))),
    CONSTRAINT user_profiles_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'paused'::text])))
);


--
-- Name: user_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_settings (
    user_id uuid DEFAULT auth.uid() NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: voice_assistant_rate_limits voice_assistant_rate_limits_pkey; Type: CONSTRAINT; Schema: private; Owner: -
--

ALTER TABLE ONLY private.voice_assistant_rate_limits
    ADD CONSTRAINT voice_assistant_rate_limits_pkey PRIMARY KEY (id);


--
-- Name: agenda_events agenda_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.agenda_events
    ADD CONSTRAINT agenda_events_pkey PRIMARY KEY (id);


--
-- Name: apartments apartments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.apartments
    ADD CONSTRAINT apartments_pkey PRIMARY KEY (user_id, id);


--
-- Name: bookings bookings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookings
    ADD CONSTRAINT bookings_pkey PRIMARY KEY (user_id, id);


--
-- Name: guest_review_tokens guest_review_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guest_review_tokens
    ADD CONSTRAINT guest_review_tokens_pkey PRIMARY KEY (id);


--
-- Name: guest_review_tokens guest_review_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guest_review_tokens
    ADD CONSTRAINT guest_review_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: guest_reviews guest_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guest_reviews
    ADD CONSTRAINT guest_reviews_pkey PRIMARY KEY (id);


--
-- Name: owner_access_tokens owner_access_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.owner_access_tokens
    ADD CONSTRAINT owner_access_tokens_pkey PRIMARY KEY (id);


--
-- Name: owner_access_tokens owner_access_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.owner_access_tokens
    ADD CONSTRAINT owner_access_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: personal_agenda_events personal_agenda_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_agenda_events
    ADD CONSTRAINT personal_agenda_events_pkey PRIMARY KEY (user_id, id);


--
-- Name: public_booking_rate_limits public_booking_rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_booking_rate_limits
    ADD CONSTRAINT public_booking_rate_limits_pkey PRIMARY KEY (id);


--
-- Name: public_booking_requests public_booking_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_booking_requests
    ADD CONSTRAINT public_booking_requests_pkey PRIMARY KEY (id);


--
-- Name: public_listing_availability_rate_limits public_listing_availability_rate_limits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_listing_availability_rate_limits
    ADD CONSTRAINT public_listing_availability_rate_limits_pkey PRIMARY KEY (id);


--
-- Name: public_listings public_listings_apartment_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_listings
    ADD CONSTRAINT public_listings_apartment_unique UNIQUE (user_id, apartment_id);


--
-- Name: public_listings public_listings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_listings
    ADD CONSTRAINT public_listings_pkey PRIMARY KEY (id);


--
-- Name: public_owner_sites public_owner_sites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_owner_sites
    ADD CONSTRAINT public_owner_sites_pkey PRIMARY KEY (id);


--
-- Name: public_owner_sites public_owner_sites_site_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_owner_sites
    ADD CONSTRAINT public_owner_sites_site_slug_key UNIQUE (site_slug);


--
-- Name: public_owner_sites public_owner_sites_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_owner_sites
    ADD CONSTRAINT public_owner_sites_user_id_key UNIQUE (user_id);


--
-- Name: public_owner_sites public_owner_sites_user_slug_unique; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_owner_sites
    ADD CONSTRAINT public_owner_sites_user_slug_unique UNIQUE (user_id, site_slug);


--
-- Name: saas_alerts saas_alerts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_alerts
    ADD CONSTRAINT saas_alerts_pkey PRIMARY KEY (id);


--
-- Name: saas_health_checks saas_health_checks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_health_checks
    ADD CONSTRAINT saas_health_checks_pkey PRIMARY KEY (id);


--
-- Name: saas_plans saas_plans_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_plans
    ADD CONSTRAINT saas_plans_code_key UNIQUE (code);


--
-- Name: saas_plans saas_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_plans
    ADD CONSTRAINT saas_plans_pkey PRIMARY KEY (id);


--
-- Name: saas_subscriptions saas_subscriptions_billing_provider_provider_subscription_i_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_subscriptions
    ADD CONSTRAINT saas_subscriptions_billing_provider_provider_subscription_i_key UNIQUE (billing_provider, provider_subscription_id);


--
-- Name: saas_subscriptions saas_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_subscriptions
    ADD CONSTRAINT saas_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: saas_usage_events saas_usage_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_usage_events
    ADD CONSTRAINT saas_usage_events_pkey PRIMARY KEY (id);


--
-- Name: user_profiles user_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_pkey PRIMARY KEY (user_id);


--
-- Name: user_settings user_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_settings
    ADD CONSTRAINT user_settings_pkey PRIMARY KEY (user_id);


--
-- Name: voice_assistant_rate_limits_created_idx; Type: INDEX; Schema: private; Owner: -
--

CREATE INDEX voice_assistant_rate_limits_created_idx ON private.voice_assistant_rate_limits USING btree (created_at);


--
-- Name: voice_assistant_rate_limits_user_created_idx; Type: INDEX; Schema: private; Owner: -
--

CREATE INDEX voice_assistant_rate_limits_user_created_idx ON private.voice_assistant_rate_limits USING btree (user_id, created_at);


--
-- Name: agenda_events_user_start_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX agenda_events_user_start_idx ON public.agenda_events USING btree (user_id, start_at);


--
-- Name: guest_review_tokens_booking_active_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX guest_review_tokens_booking_active_idx ON public.guest_review_tokens USING btree (owner_user_id, booking_id, expires_at DESC) WHERE (used_at IS NULL);


--
-- Name: guest_review_tokens_listing_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX guest_review_tokens_listing_id_idx ON public.guest_review_tokens USING btree (listing_id);


--
-- Name: guest_reviews_listing_published_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX guest_reviews_listing_published_idx ON public.guest_reviews USING btree (listing_id, is_published, created_at DESC);


--
-- Name: guest_reviews_user_booking_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX guest_reviews_user_booking_unique ON public.guest_reviews USING btree (user_id, booking_id) WHERE (booking_id IS NOT NULL);


--
-- Name: guest_reviews_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX guest_reviews_user_id_idx ON public.guest_reviews USING btree (user_id);


--
-- Name: owner_access_tokens_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX owner_access_tokens_user_id_idx ON public.owner_access_tokens USING btree (user_id);


--
-- Name: public_booking_rate_limits_lookup_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX public_booking_rate_limits_lookup_idx ON public.public_booking_rate_limits USING btree (ip_hash, listing_id, created_at DESC);


--
-- Name: public_booking_requests_apartment_dates_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX public_booking_requests_apartment_dates_idx ON public.public_booking_requests USING btree (owner_user_id, apartment_id, checkin, checkout) WHERE (status = 'pending'::text);


--
-- Name: public_booking_requests_listing_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX public_booking_requests_listing_id_idx ON public.public_booking_requests USING btree (listing_id);


--
-- Name: public_booking_requests_owner_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX public_booking_requests_owner_status_idx ON public.public_booking_requests USING btree (owner_user_id, status, created_at DESC);


--
-- Name: public_listing_availability_rate_limits_lookup_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX public_listing_availability_rate_limits_lookup_idx ON public.public_listing_availability_rate_limits USING btree (ip_hash, listing_id, created_at);


--
-- Name: public_listings_owner_site_fk_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX public_listings_owner_site_fk_idx ON public.public_listings USING btree (user_id, site_slug);


--
-- Name: public_listings_site_slug_published_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX public_listings_site_slug_published_idx ON public.public_listings USING btree (site_slug, is_published, display_order);


--
-- Name: saas_alerts_open_fingerprint_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX saas_alerts_open_fingerprint_idx ON public.saas_alerts USING btree (fingerprint) WHERE ((status <> 'resolved'::text) AND (fingerprint IS NOT NULL));


--
-- Name: saas_alerts_resolved_by_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX saas_alerts_resolved_by_idx ON public.saas_alerts USING btree (resolved_by);


--
-- Name: saas_alerts_status_recent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX saas_alerts_status_recent_idx ON public.saas_alerts USING btree (status, severity, last_seen_at DESC);


--
-- Name: saas_health_checks_component_recent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX saas_health_checks_component_recent_idx ON public.saas_health_checks USING btree (component, checked_at DESC);


--
-- Name: saas_subscriptions_plan_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX saas_subscriptions_plan_id_idx ON public.saas_subscriptions USING btree (plan_id);


--
-- Name: saas_subscriptions_user_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX saas_subscriptions_user_status_idx ON public.saas_subscriptions USING btree (user_id, status, current_period_end DESC);


--
-- Name: saas_usage_events_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX saas_usage_events_user_created_idx ON public.saas_usage_events USING btree (user_id, created_at DESC);


--
-- Name: public_owner_sites trg_guard_owner_site_admin_fields; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_guard_owner_site_admin_fields BEFORE UPDATE ON public.public_owner_sites FOR EACH ROW EXECUTE FUNCTION public.guard_owner_site_admin_fields();


--
-- Name: bookings trg_guard_public_booking_overlap; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_guard_public_booking_overlap BEFORE INSERT OR UPDATE OF data, deleted, user_id ON public.bookings FOR EACH ROW EXECUTE FUNCTION public.guard_public_booking_overlap();


--
-- Name: public_owner_sites trg_prevent_owner_site_self_activation; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_prevent_owner_site_self_activation BEFORE UPDATE OF site_enabled ON public.public_owner_sites FOR EACH ROW EXECUTE FUNCTION public.prevent_owner_site_self_activation();


--
-- Name: guest_review_tokens guest_review_tokens_listing_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guest_review_tokens
    ADD CONSTRAINT guest_review_tokens_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.public_listings(id) ON DELETE CASCADE;


--
-- Name: guest_reviews guest_reviews_listing_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guest_reviews
    ADD CONSTRAINT guest_reviews_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.public_listings(id) ON DELETE CASCADE;


--
-- Name: guest_reviews guest_reviews_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.guest_reviews
    ADD CONSTRAINT guest_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: owner_access_tokens owner_access_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.owner_access_tokens
    ADD CONSTRAINT owner_access_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: personal_agenda_events personal_agenda_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_agenda_events
    ADD CONSTRAINT personal_agenda_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: public_booking_requests public_booking_requests_listing_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_booking_requests
    ADD CONSTRAINT public_booking_requests_listing_id_fkey FOREIGN KEY (listing_id) REFERENCES public.public_listings(id) ON DELETE RESTRICT;


--
-- Name: public_booking_requests public_booking_requests_owner_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_booking_requests
    ADD CONSTRAINT public_booking_requests_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: public_listings public_listings_apartment_fk; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_listings
    ADD CONSTRAINT public_listings_apartment_fk FOREIGN KEY (user_id, apartment_id) REFERENCES public.apartments(user_id, id) ON DELETE CASCADE;


--
-- Name: public_listings public_listings_owner_site_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_listings
    ADD CONSTRAINT public_listings_owner_site_fkey FOREIGN KEY (user_id, site_slug) REFERENCES public.public_owner_sites(user_id, site_slug) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: public_listings public_listings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_listings
    ADD CONSTRAINT public_listings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: public_owner_sites public_owner_sites_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.public_owner_sites
    ADD CONSTRAINT public_owner_sites_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: saas_alerts saas_alerts_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_alerts
    ADD CONSTRAINT saas_alerts_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES auth.users(id);


--
-- Name: saas_subscriptions saas_subscriptions_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_subscriptions
    ADD CONSTRAINT saas_subscriptions_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.saas_plans(id) ON DELETE RESTRICT;


--
-- Name: saas_subscriptions saas_subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_subscriptions
    ADD CONSTRAINT saas_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: saas_usage_events saas_usage_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saas_usage_events
    ADD CONSTRAINT saas_usage_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_profiles user_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_profiles
    ADD CONSTRAINT user_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: voice_assistant_rate_limits; Type: ROW SECURITY; Schema: private; Owner: -
--

ALTER TABLE private.voice_assistant_rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: saas_plans Active SaaS plans are public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Active SaaS plans are public" ON public.saas_plans FOR SELECT TO authenticated, anon USING (((is_active = true) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: saas_plans Admins delete SaaS plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins delete SaaS plans" ON public.saas_plans FOR DELETE TO authenticated USING (( SELECT private.is_admin() AS is_admin));


--
-- Name: saas_subscriptions Admins delete SaaS subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins delete SaaS subscriptions" ON public.saas_subscriptions FOR DELETE TO authenticated USING (( SELECT private.is_admin() AS is_admin));


--
-- Name: saas_plans Admins insert SaaS plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins insert SaaS plans" ON public.saas_plans FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_admin() AS is_admin));


--
-- Name: saas_subscriptions Admins insert SaaS subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins insert SaaS subscriptions" ON public.saas_subscriptions FOR INSERT TO authenticated WITH CHECK (( SELECT private.is_admin() AS is_admin));


--
-- Name: saas_alerts Admins manage SaaS alerts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage SaaS alerts" ON public.saas_alerts TO authenticated USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));


--
-- Name: saas_health_checks Admins read SaaS health checks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins read SaaS health checks" ON public.saas_health_checks FOR SELECT TO authenticated USING (( SELECT private.is_admin() AS is_admin));


--
-- Name: saas_plans Admins update SaaS plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins update SaaS plans" ON public.saas_plans FOR UPDATE TO authenticated USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));


--
-- Name: saas_subscriptions Admins update SaaS subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins update SaaS subscriptions" ON public.saas_subscriptions FOR UPDATE TO authenticated USING (( SELECT private.is_admin() AS is_admin)) WITH CHECK (( SELECT private.is_admin() AS is_admin));


--
-- Name: apartments Anon can read apartments backing published listings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anon can read apartments backing published listings" ON public.apartments FOR SELECT TO anon USING (((deleted = false) AND (EXISTS ( SELECT 1
   FROM (public.public_listings l
     JOIN public.public_owner_sites s ON (((s.user_id = l.user_id) AND (s.site_slug = l.site_slug))))
  WHERE ((l.user_id = apartments.user_id) AND (l.apartment_id = apartments.id) AND (l.is_published = true) AND (s.site_enabled = true) AND private.is_user_approved(l.user_id))))));


--
-- Name: public_owner_sites Anon can read enabled public sites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anon can read enabled public sites" ON public.public_owner_sites FOR SELECT TO anon USING (((site_enabled = true) AND private.is_user_approved(user_id)));


--
-- Name: public_listings Anon can read published listings for enabled sites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anon can read published listings for enabled sites" ON public.public_listings FOR SELECT TO anon USING (((is_published = true) AND private.is_user_approved(user_id) AND (EXISTS ( SELECT 1
   FROM public.public_owner_sites s
  WHERE ((s.user_id = public_listings.user_id) AND (s.site_slug = public_listings.site_slug) AND (s.site_enabled = true)))) AND private.is_public_listing_active(user_id, apartment_id)));


--
-- Name: guest_reviews Anon can read published reviews on public listings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anon can read published reviews on public listings" ON public.guest_reviews FOR SELECT TO anon USING (((is_published = true) AND (listing_id IN ( SELECT l.id
   FROM public.public_listings l
  WHERE (l.is_published = true)))));


--
-- Name: agenda_events Approved users manage agenda; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Approved users manage agenda" ON public.agenda_events TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text)))))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text))))));


--
-- Name: apartments Approved users manage apartments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Approved users manage apartments" ON public.apartments TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text)))))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text))))));


--
-- Name: bookings Approved users manage bookings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Approved users manage bookings" ON public.bookings TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text)))))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text))))));


--
-- Name: user_settings Approved users manage settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Approved users manage settings" ON public.user_settings TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text)))))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text))))));


--
-- Name: personal_agenda_events Approved users manage their own private agenda; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Approved users manage their own private agenda" ON public.personal_agenda_events TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text)))))) WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text))))));


--
-- Name: public_booking_requests Managers can read their own public booking requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Managers can read their own public booking requests" ON public.public_booking_requests FOR SELECT TO authenticated USING ((((owner_user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(owner_user_id)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: guest_review_tokens No direct client access to guest review tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "No direct client access to guest review tokens" ON public.guest_review_tokens TO authenticated, anon USING (false) WITH CHECK (false);


--
-- Name: public_listings Owners and admins manage own public listings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners and admins manage own public listings" ON public.public_listings TO authenticated USING ((((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)) OR ( SELECT private.is_admin() AS is_admin))) WITH CHECK ((((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: public_owner_sites Owners create own site settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners create own site settings" ON public.public_owner_sites FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)));


--
-- Name: public_owner_sites Owners delete own site settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners delete own site settings" ON public.public_owner_sites FOR DELETE TO authenticated USING ((((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: public_booking_rate_limits Owners delete rate limits for own listings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners delete rate limits for own listings" ON public.public_booking_rate_limits FOR DELETE TO authenticated USING ((EXISTS ( SELECT 1
   FROM (public.public_listings l
     JOIN public.user_profiles p ON ((p.user_id = ( SELECT auth.uid() AS uid))))
  WHERE ((l.id = public_booking_rate_limits.listing_id) AND (l.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text)))));


--
-- Name: owner_access_tokens Owners delete their owner access tokens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners delete their owner access tokens" ON public.owner_access_tokens FOR DELETE TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.user_profiles p
  WHERE ((p.user_id = ( SELECT auth.uid() AS uid)) AND (p.status = 'approved'::text))))));


--
-- Name: public_booking_requests Owners delete their public booking requests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners delete their public booking requests" ON public.public_booking_requests FOR DELETE TO authenticated USING ((((owner_user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(owner_user_id)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: guest_reviews Owners manage their own guest reviews; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners manage their own guest reviews" ON public.guest_reviews TO authenticated USING ((((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)) OR ( SELECT private.is_admin() AS is_admin))) WITH CHECK ((( SELECT private.is_admin() AS is_admin) OR ((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id) AND (EXISTS ( SELECT 1
   FROM public.public_listings l
  WHERE ((l.id = guest_reviews.listing_id) AND (l.user_id = ( SELECT auth.uid() AS uid))))))));


--
-- Name: public_owner_sites Owners read own site settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners read own site settings" ON public.public_owner_sites FOR SELECT TO authenticated USING ((((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: public_owner_sites Owners update own site settings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Owners update own site settings" ON public.public_owner_sites FOR UPDATE TO authenticated USING ((((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)) OR ( SELECT private.is_admin() AS is_admin))) WITH CHECK ((((user_id = ( SELECT auth.uid() AS uid)) AND private.is_user_approved(user_id)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: user_profiles Users and admins can read profiles; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users and admins can read profiles" ON public.user_profiles FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: saas_subscriptions Users and admins read SaaS subscriptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users and admins read SaaS subscriptions" ON public.saas_subscriptions FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: saas_usage_events Users and admins read SaaS usage events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users and admins read SaaS usage events" ON public.saas_usage_events FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR ( SELECT private.is_admin() AS is_admin)));


--
-- Name: agenda_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.agenda_events ENABLE ROW LEVEL SECURITY;

--
-- Name: apartments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.apartments ENABLE ROW LEVEL SECURITY;

--
-- Name: bookings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

--
-- Name: guest_review_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.guest_review_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: guest_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.guest_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: owner_access_tokens; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.owner_access_tokens ENABLE ROW LEVEL SECURITY;

--
-- Name: personal_agenda_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.personal_agenda_events ENABLE ROW LEVEL SECURITY;

--
-- Name: public_booking_rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.public_booking_rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: public_booking_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.public_booking_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: public_listing_availability_rate_limits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.public_listing_availability_rate_limits ENABLE ROW LEVEL SECURITY;

--
-- Name: public_listings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.public_listings ENABLE ROW LEVEL SECURITY;

--
-- Name: public_owner_sites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.public_owner_sites ENABLE ROW LEVEL SECURITY;

--
-- Name: saas_alerts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.saas_alerts ENABLE ROW LEVEL SECURITY;

--
-- Name: saas_health_checks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.saas_health_checks ENABLE ROW LEVEL SECURITY;

--
-- Name: saas_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.saas_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: saas_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.saas_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: saas_usage_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.saas_usage_events ENABLE ROW LEVEL SECURITY;

--
-- Name: user_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: user_settings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA private; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA private TO anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT USAGE ON SCHEMA private TO service_role;


--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;


--
-- Name: FUNCTION admin_set_user_status(target_user_id uuid, new_status text); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.admin_set_user_status(target_user_id uuid, new_status text) FROM PUBLIC;
GRANT ALL ON FUNCTION private.admin_set_user_status(target_user_id uuid, new_status text) TO service_role;
GRANT ALL ON FUNCTION private.admin_set_user_status(target_user_id uuid, new_status text) TO authenticated;


--
-- Name: FUNCTION is_admin(); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION private.is_admin() TO service_role;
GRANT ALL ON FUNCTION private.is_admin() TO anon;
GRANT ALL ON FUNCTION private.is_admin() TO authenticated;


--
-- Name: FUNCTION is_public_listing_active(target_user_id uuid, target_apartment_id text); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.is_public_listing_active(target_user_id uuid, target_apartment_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION private.is_public_listing_active(target_user_id uuid, target_apartment_id text) TO service_role;
GRANT ALL ON FUNCTION private.is_public_listing_active(target_user_id uuid, target_apartment_id text) TO anon;
GRANT ALL ON FUNCTION private.is_public_listing_active(target_user_id uuid, target_apartment_id text) TO authenticated;


--
-- Name: FUNCTION is_user_approved(target_user_id uuid); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.is_user_approved(target_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION private.is_user_approved(target_user_id uuid) TO anon;
GRANT ALL ON FUNCTION private.is_user_approved(target_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION private.is_user_approved(target_user_id uuid) TO service_role;


--
-- Name: FUNCTION owner_portal_create_link(target_apartment_id text); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.owner_portal_create_link(target_apartment_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION private.owner_portal_create_link(target_apartment_id text) TO service_role;
GRANT ALL ON FUNCTION private.owner_portal_create_link(target_apartment_id text) TO authenticated;


--
-- Name: FUNCTION owner_portal_get(target_token text, target_year integer); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.owner_portal_get(target_token text, target_year integer) FROM PUBLIC;
GRANT ALL ON FUNCTION private.owner_portal_get(target_token text, target_year integer) TO service_role;
GRANT ALL ON FUNCTION private.owner_portal_get(target_token text, target_year integer) TO anon;
GRANT ALL ON FUNCTION private.owner_portal_get(target_token text, target_year integer) TO authenticated;


--
-- Name: FUNCTION owner_portal_revoke_link(target_apartment_id text); Type: ACL; Schema: private; Owner: -
--

REVOKE ALL ON FUNCTION private.owner_portal_revoke_link(target_apartment_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION private.owner_portal_revoke_link(target_apartment_id text) TO service_role;
GRANT ALL ON FUNCTION private.owner_portal_revoke_link(target_apartment_id text) TO authenticated;


--
-- Name: FUNCTION admin_set_user_status(target_user_id uuid, new_status text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_set_user_status(target_user_id uuid, new_status text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_set_user_status(target_user_id uuid, new_status text) TO service_role;
GRANT ALL ON FUNCTION public.admin_set_user_status(target_user_id uuid, new_status text) TO authenticated;


--
-- Name: FUNCTION consume_public_booking_rate_limit(p_ip_hash text, p_listing_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consume_public_booking_rate_limit(p_ip_hash text, p_listing_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consume_public_booking_rate_limit(p_ip_hash text, p_listing_id uuid) TO service_role;


--
-- Name: FUNCTION consume_public_listing_availability_rate_limit(p_ip_hash text, p_listing_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consume_public_listing_availability_rate_limit(p_ip_hash text, p_listing_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consume_public_listing_availability_rate_limit(p_ip_hash text, p_listing_id uuid) TO service_role;


--
-- Name: FUNCTION consume_voice_assistant_rate_limit_for_user(p_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.consume_voice_assistant_rate_limit_for_user(p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.consume_voice_assistant_rate_limit_for_user(p_user_id uuid) TO service_role;


--
-- Name: FUNCTION create_public_booking_request(p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer, p_children integer, p_babies integer, p_message text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.create_public_booking_request(p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer, p_children integer, p_babies integer, p_message text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.create_public_booking_request(p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer, p_children integer, p_babies integer, p_message text) TO service_role;


--
-- Name: FUNCTION decide_public_booking_request(p_request_id uuid, p_actor_user_id uuid, p_action text, p_decision_note text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.decide_public_booking_request(p_request_id uuid, p_actor_user_id uuid, p_action text, p_decision_note text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.decide_public_booking_request(p_request_id uuid, p_actor_user_id uuid, p_action text, p_decision_note text) TO service_role;


--
-- Name: FUNCTION delete_apartment_bundle(target_apartment_id text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.delete_apartment_bundle(target_apartment_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.delete_apartment_bundle(target_apartment_id text) TO authenticated;
GRANT ALL ON FUNCTION public.delete_apartment_bundle(target_apartment_id text) TO service_role;


--
-- Name: FUNCTION get_public_listing_availability(p_listing_id uuid, p_from date, p_to date); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_public_listing_availability(p_listing_id uuid, p_from date, p_to date) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_public_listing_availability(p_listing_id uuid, p_from date, p_to date) TO service_role;


--
-- Name: FUNCTION guard_owner_site_admin_fields(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.guard_owner_site_admin_fields() TO anon;
GRANT ALL ON FUNCTION public.guard_owner_site_admin_fields() TO authenticated;
GRANT ALL ON FUNCTION public.guard_owner_site_admin_fields() TO service_role;


--
-- Name: FUNCTION guard_public_booking_overlap(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.guard_public_booking_overlap() TO anon;
GRANT ALL ON FUNCTION public.guard_public_booking_overlap() TO authenticated;
GRANT ALL ON FUNCTION public.guard_public_booking_overlap() TO service_role;


--
-- Name: FUNCTION handle_new_user(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;


--
-- Name: FUNCTION is_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_admin() TO service_role;
GRANT ALL ON FUNCTION public.is_admin() TO anon;
GRANT ALL ON FUNCTION public.is_admin() TO authenticated;


--
-- Name: FUNCTION keep_project_active(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.keep_project_active() FROM PUBLIC;
GRANT ALL ON FUNCTION public.keep_project_active() TO authenticated;
GRANT ALL ON FUNCTION public.keep_project_active() TO service_role;
GRANT ALL ON FUNCTION public.keep_project_active() TO anon;


--
-- Name: FUNCTION list_manager_public_booking_requests(p_actor_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.list_manager_public_booking_requests(p_actor_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.list_manager_public_booking_requests(p_actor_user_id uuid) TO service_role;


--
-- Name: FUNCTION merge_owner_site_texts(p_site_slug text, p_patch jsonb, p_remove_keys text[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.merge_owner_site_texts(p_site_slug text, p_patch jsonb, p_remove_keys text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.merge_owner_site_texts(p_site_slug text, p_patch jsonb, p_remove_keys text[]) TO authenticated;
GRANT ALL ON FUNCTION public.merge_owner_site_texts(p_site_slug text, p_patch jsonb, p_remove_keys text[]) TO service_role;


--
-- Name: FUNCTION owner_portal_create_link(target_apartment_id text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.owner_portal_create_link(target_apartment_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.owner_portal_create_link(target_apartment_id text) TO service_role;
GRANT ALL ON FUNCTION public.owner_portal_create_link(target_apartment_id text) TO authenticated;


--
-- Name: FUNCTION owner_portal_get(target_token text, target_year integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.owner_portal_get(target_token text, target_year integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.owner_portal_get(target_token text, target_year integer) TO service_role;
GRANT ALL ON FUNCTION public.owner_portal_get(target_token text, target_year integer) TO anon;
GRANT ALL ON FUNCTION public.owner_portal_get(target_token text, target_year integer) TO authenticated;


--
-- Name: FUNCTION owner_portal_revoke_link(target_apartment_id text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.owner_portal_revoke_link(target_apartment_id text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.owner_portal_revoke_link(target_apartment_id text) TO service_role;
GRANT ALL ON FUNCTION public.owner_portal_revoke_link(target_apartment_id text) TO authenticated;


--
-- Name: FUNCTION prevent_owner_site_self_activation(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.prevent_owner_site_self_activation() TO anon;
GRANT ALL ON FUNCTION public.prevent_owner_site_self_activation() TO authenticated;
GRANT ALL ON FUNCTION public.prevent_owner_site_self_activation() TO service_role;


--
-- Name: FUNCTION submit_guest_review_atomic(p_token_hash text, p_rating smallint, p_comment text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_guest_review_atomic(p_token_hash text, p_rating smallint, p_comment text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_guest_review_atomic(p_token_hash text, p_rating smallint, p_comment text) TO service_role;


--
-- Name: FUNCTION submit_public_booking_request(p_ip_hash text, p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer, p_children integer, p_babies integer, p_message text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_public_booking_request(p_ip_hash text, p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer, p_children integer, p_babies integer, p_message text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_public_booking_request(p_ip_hash text, p_listing_id uuid, p_guest_name text, p_guest_email text, p_guest_phone text, p_checkin date, p_checkout date, p_adults integer, p_children integer, p_babies integer, p_message text) TO service_role;


--
-- Name: FUNCTION sync_signature(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.sync_signature() FROM PUBLIC;
GRANT ALL ON FUNCTION public.sync_signature() TO authenticated;
GRANT ALL ON FUNCTION public.sync_signature() TO service_role;


--
-- Name: TABLE agenda_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.agenda_events TO authenticated;
GRANT ALL ON TABLE public.agenda_events TO service_role;


--
-- Name: TABLE apartments; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE public.apartments TO authenticated;
GRANT ALL ON TABLE public.apartments TO service_role;


--
-- Name: COLUMN apartments.user_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(user_id) ON TABLE public.apartments TO anon;


--
-- Name: COLUMN apartments.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.apartments TO anon;


--
-- Name: COLUMN apartments.deleted; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(deleted) ON TABLE public.apartments TO anon;


--
-- Name: COLUMN apartments.public_contract_end_date; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(public_contract_end_date) ON TABLE public.apartments TO anon;


--
-- Name: TABLE bookings; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE public.bookings TO authenticated;
GRANT ALL ON TABLE public.bookings TO service_role;


--
-- Name: TABLE guest_review_tokens; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.guest_review_tokens TO service_role;


--
-- Name: TABLE guest_reviews; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE public.guest_reviews TO authenticated;
GRANT ALL ON TABLE public.guest_reviews TO service_role;


--
-- Name: COLUMN guest_reviews.listing_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(listing_id) ON TABLE public.guest_reviews TO anon;


--
-- Name: COLUMN guest_reviews.rating; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(rating) ON TABLE public.guest_reviews TO anon;


--
-- Name: COLUMN guest_reviews.comment; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(comment) ON TABLE public.guest_reviews TO anon;


--
-- Name: COLUMN guest_reviews.is_published; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(is_published) ON TABLE public.guest_reviews TO anon;


--
-- Name: COLUMN guest_reviews.created_at; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(created_at) ON TABLE public.guest_reviews TO anon;


--
-- Name: TABLE owner_access_tokens; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.owner_access_tokens TO service_role;
GRANT SELECT,DELETE ON TABLE public.owner_access_tokens TO authenticated;


--
-- Name: TABLE personal_agenda_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.personal_agenda_events TO authenticated;
GRANT ALL ON TABLE public.personal_agenda_events TO service_role;


--
-- Name: TABLE public_booking_rate_limits; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.public_booking_rate_limits TO service_role;
GRANT SELECT,DELETE ON TABLE public.public_booking_rate_limits TO authenticated;


--
-- Name: SEQUENCE public_booking_rate_limits_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.public_booking_rate_limits_id_seq TO anon;
GRANT ALL ON SEQUENCE public.public_booking_rate_limits_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.public_booking_rate_limits_id_seq TO service_role;


--
-- Name: TABLE public_booking_requests; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.public_booking_requests TO service_role;
GRANT SELECT,DELETE ON TABLE public.public_booking_requests TO authenticated;


--
-- Name: TABLE public_listings; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE public.public_listings TO authenticated;
GRANT ALL ON TABLE public.public_listings TO service_role;


--
-- Name: COLUMN public_listings.id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(id) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.user_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(user_id) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.apartment_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(apartment_id) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.title; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(title) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.summary; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(summary) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.description; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(description) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.location; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(location) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.property_type; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(property_type) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.max_guests; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(max_guests) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.bedroom_count; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(bedroom_count) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.bathroom_count; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(bathroom_count) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.price_from; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(price_from) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.currency; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(currency) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.photo_urls; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(photo_urls) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.amenities; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(amenities) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.is_published; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(is_published) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.display_order; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(display_order) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.site_slug; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(site_slug) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.price_to; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(price_to) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.min_notice_days; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(min_notice_days) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.min_nights; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(min_nights) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.max_nights; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(max_nights) ON TABLE public.public_listings TO anon;


--
-- Name: COLUMN public_listings.photo_crop; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(photo_crop) ON TABLE public.public_listings TO anon;


--
-- Name: TABLE public_guest_reviews; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.public_guest_reviews TO service_role;
GRANT SELECT ON TABLE public.public_guest_reviews TO anon;
GRANT SELECT ON TABLE public.public_guest_reviews TO authenticated;


--
-- Name: TABLE public_listing_availability_rate_limits; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.public_listing_availability_rate_limits TO service_role;


--
-- Name: SEQUENCE public_listing_availability_rate_limits_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.public_listing_availability_rate_limits_id_seq TO anon;
GRANT ALL ON SEQUENCE public.public_listing_availability_rate_limits_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.public_listing_availability_rate_limits_id_seq TO service_role;


--
-- Name: TABLE public_owner_sites; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE public.public_owner_sites TO authenticated;
GRANT ALL ON TABLE public.public_owner_sites TO service_role;


--
-- Name: COLUMN public_owner_sites.user_id; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(user_id) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.site_slug; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(site_slug) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.site_name; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(site_name) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.tagline; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(tagline) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.description; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(description) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.hero_photo_url; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(hero_photo_url) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.contact_email; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(contact_email) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.contact_phone; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(contact_phone) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.whatsapp; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(whatsapp) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.site_enabled; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(site_enabled) ON TABLE public.public_owner_sites TO anon;


--
-- Name: COLUMN public_owner_sites.site_texts; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT(site_texts) ON TABLE public.public_owner_sites TO anon;


--
-- Name: TABLE public_listings_public; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.public_listings_public TO service_role;
GRANT SELECT ON TABLE public.public_listings_public TO anon;
GRANT SELECT ON TABLE public.public_listings_public TO authenticated;


--
-- Name: TABLE public_owner_sites_public; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.public_owner_sites_public TO service_role;
GRANT SELECT ON TABLE public.public_owner_sites_public TO anon;
GRANT SELECT ON TABLE public.public_owner_sites_public TO authenticated;


--
-- Name: TABLE saas_alerts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.saas_alerts TO service_role;
GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.saas_alerts TO authenticated;


--
-- Name: TABLE saas_health_checks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.saas_health_checks TO service_role;
GRANT SELECT ON TABLE public.saas_health_checks TO authenticated;


--
-- Name: SEQUENCE saas_health_checks_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.saas_health_checks_id_seq TO anon;
GRANT ALL ON SEQUENCE public.saas_health_checks_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.saas_health_checks_id_seq TO service_role;


--
-- Name: TABLE saas_plans; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.saas_plans TO service_role;
GRANT SELECT ON TABLE public.saas_plans TO anon;
GRANT SELECT ON TABLE public.saas_plans TO authenticated;


--
-- Name: TABLE saas_subscriptions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.saas_subscriptions TO service_role;
GRANT SELECT ON TABLE public.saas_subscriptions TO authenticated;


--
-- Name: TABLE saas_usage_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.saas_usage_events TO service_role;
GRANT SELECT ON TABLE public.saas_usage_events TO authenticated;


--
-- Name: SEQUENCE saas_usage_events_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.saas_usage_events_id_seq TO anon;
GRANT ALL ON SEQUENCE public.saas_usage_events_id_seq TO authenticated;
GRANT ALL ON SEQUENCE public.saas_usage_events_id_seq TO service_role;


--
-- Name: TABLE user_profiles; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,MAINTAIN ON TABLE public.user_profiles TO authenticated;
GRANT ALL ON TABLE public.user_profiles TO service_role;


--
-- Name: TABLE user_settings; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,MAINTAIN,UPDATE ON TABLE public.user_settings TO authenticated;
GRANT ALL ON TABLE public.user_settings TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: private; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA private GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--



--
-- PostgreSQL database dump complete
--

\unrestrict RclrfqSp80WZU4rrulUiOYaajZvEe74aA82IGMfC1aVZTynMCUPYrq3nMHSl4eB

--
-- PostgreSQL database dump
--

\restrict tSQTHe4TzwACmf9LvyBanJNJGvsZfNSyvEn7TVK2VYllX4cZoJGqzwxFa3W0YYK

-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.12 (Ubuntu 17.12-1.pgdg26.04+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: buckets; Type: TABLE DATA; Schema: storage; Owner: supabase_storage_admin
--

INSERT INTO storage.buckets (id, name, owner, created_at, updated_at, public, avif_autodetection, file_size_limit, allowed_mime_types, owner_id, type, versioning_status, lifecycle_configuration, lifecycle_configuration_generation) VALUES ('site-images-private', 'site-images-private', NULL, '2026-11-26 00:07:28.185525+00', '2026-11-26 00:07:28.185525+00', false, false, 8388608, '{image/jpeg,image/png,image/webp,image/gif}', NULL, 'STANDARD', 'DISABLED', NULL, NULL);
INSERT INTO storage.buckets (id, name, owner, created_at, updated_at, public, avif_autodetection, file_size_limit, allowed_mime_types, owner_id, type, versioning_status, lifecycle_configuration, lifecycle_configuration_generation) VALUES ('site-images', 'site-images', NULL, '2026-11-25 19:27:46.834879+00', '2026-11-25 19:27:46.834879+00', false, false, 8388608, '{image/jpeg,image/png,image/webp,image/gif}', NULL, 'STANDARD', 'DISABLED', NULL, NULL);


--
-- PostgreSQL database dump complete
--

\unrestrict tSQTHe4TzwACmf9LvyBanJNJGvsZfNSyvEn7TVK2VYllX4cZoJGqzwxFa3W0YYK

