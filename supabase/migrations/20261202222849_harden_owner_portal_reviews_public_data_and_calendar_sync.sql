-- Owner portal links are scoped to one apartment, never to a free-text email.
CREATE OR REPLACE FUNCTION private.owner_portal_create_link(target_apartment_id text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE v_token text;
BEGIN
  IF NOT private.mfa_access_allowed() THEN RAISE EXCEPTION 'Vérification multifacteur requise' USING ERRCODE='42501'; END IF;
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_profiles WHERE user_id=(SELECT auth.uid()) AND status='approved') THEN
    RAISE EXCEPTION 'Compte approuvé requis' USING ERRCODE='42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.apartments a WHERE a.user_id=(SELECT auth.uid()) AND a.id=target_apartment_id AND a.deleted=false) THEN
    RAISE EXCEPTION 'Logement introuvable' USING ERRCODE='P0002';
  END IF;
  v_token:=encode(extensions.gen_random_bytes(32),'hex');
  UPDATE public.owner_access_tokens SET revoked_at=now()
   WHERE user_id=(SELECT auth.uid()) AND apartment_id=target_apartment_id AND revoked_at IS NULL;
  INSERT INTO public.owner_access_tokens(user_id,apartment_id,owner_email,token_hash)
  VALUES((SELECT auth.uid()),target_apartment_id,NULL,extensions.digest(v_token,'sha256'));
  RETURN v_token;
END;$function$;

CREATE OR REPLACE FUNCTION private.owner_portal_get(target_token text,target_year integer DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
 v_link public.owner_access_tokens%rowtype;
 v_year integer:=coalesce(target_year,extract(year from now())::integer);
 v_result jsonb;
BEGIN
 IF target_token IS NULL OR target_token !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION 'Lien invalide ou expiré'; END IF;
 SELECT * INTO v_link FROM public.owner_access_tokens t
 WHERE t.token_hash=extensions.digest(target_token,'sha256') AND t.revoked_at IS NULL AND t.expires_at>now()
 LIMIT 1 FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Lien invalide ou expiré'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.user_profiles p WHERE p.user_id=v_link.user_id AND p.status='approved') THEN RAISE EXCEPTION 'Lien invalide ou expiré'; END IF;
 IF v_link.rate_window_started_at<=now()-interval '1 minute' THEN
  UPDATE public.owner_access_tokens SET rate_window_started_at=now(),rate_window_count=1 WHERE id=v_link.id;
 ELSIF v_link.rate_window_count>=60 THEN RAISE EXCEPTION 'Trop de requêtes. Merci de réessayer dans une minute.';
 ELSE UPDATE public.owner_access_tokens SET rate_window_count=rate_window_count+1 WHERE id=v_link.id; END IF;
 SELECT jsonb_build_object('year',v_year,'apartments',coalesce((
  SELECT jsonb_agg(jsonb_build_object(
   'id',a.id,'name',coalesce(a.data->>'name','Logement'),'propertyType',a.data->>'propertyType',
   'propertyAddress',a.data->>'propertyAddress','contractStartDate',nullif(a.data->>'contractStartDate',''),
   'contractEndDate',nullif(a.data->>'contractEndDate',''),
   'bookings',coalesce((
    SELECT jsonb_agg(jsonb_build_object(
     'id',b.id,'checkin',b.data->>'checkin','checkout',b.data->>'checkout','status',b.data->>'status',
     'source',b.data->>'source','adults',coalesce(nullif(b.data->>'adults','')::integer,0),
     'children',coalesce(nullif(b.data->>'children','')::integer,0),
     'total',round(nullif(b.data->>'total','')::numeric,2),
     'pricePerNight',round(coalesce(nullif(b.data->>'pricePerNight','')::numeric,0),2),
     'commissionAmount',round(nullif(b.data->>'commissionAmount','')::numeric,2),
     'commissionPercent',round(nullif(b.data->>'commissionPercent','')::numeric,2),
     'commissionMode',b.data->>'commissionMode'
    ) ORDER BY b.data->>'checkin')
    FROM public.bookings b WHERE b.user_id=v_link.user_id AND b.deleted=false
     AND coalesce(b.data->>'status','')<>'nemeconcerne' AND b.data->>'apartmentId'=a.id
     AND coalesce(b.data->>'checkin','')<((v_year+1)::text||'-01-01')
     AND coalesce(b.data->>'checkout','')>=(v_year::text||'-01-01')
   ),'[]'::jsonb)
  ) ORDER BY a.data->>'name')
  FROM public.apartments a WHERE a.user_id=v_link.user_id AND a.deleted=false AND a.id=v_link.apartment_id
 ),'[]'::jsonb)) INTO v_result;
 IF jsonb_array_length(v_result->'apartments')=0 THEN RAISE EXCEPTION 'Aucun logement associé à ce lien'; END IF;
 RETURN v_result;
END;$function$;

-- Security-barrier owner views keep public display data while hiding tenant IDs and contract dates.
CREATE OR REPLACE VIEW public.public_listings_public WITH (security_barrier=true) AS
SELECT l.id,l.title,l.summary,l.description,l.location,l.property_type,l.max_guests,
 l.bedroom_count,l.bathroom_count,l.price_from,l.currency,l.photo_urls,l.amenities,
 l.site_slug,l.display_order,l.price_to,l.min_notice_days,l.min_nights,l.max_nights,
 NULL::text AS contract_end_date,l.photo_crop
FROM public.public_listings l
JOIN public.public_owner_sites s ON s.user_id=l.user_id AND s.site_slug=l.site_slug
JOIN public.apartments a ON a.user_id=l.user_id AND a.id=l.apartment_id
WHERE l.is_published=true AND s.site_enabled=true AND a.deleted=false
 AND private.is_user_approved(l.user_id)
 AND (a.public_contract_end_date IS NULL OR
      (a.public_contract_end_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
       AND a.public_contract_end_date::date >= (now() AT TIME ZONE 'America/Guadeloupe')::date));

CREATE OR REPLACE VIEW public.public_owner_sites_public WITH (security_barrier=true) AS
SELECT site_slug,site_name,tagline,description,hero_photo_url,contact_email,contact_phone,whatsapp,site_texts
FROM public.public_owner_sites WHERE site_enabled=true AND private.is_user_approved(user_id);

CREATE OR REPLACE VIEW public.public_guest_reviews WITH (security_barrier=true) AS
SELECT r.listing_id,r.rating,r.comment,'Voyageur'::text AS display_name,r.created_at
FROM public.guest_reviews r JOIN public.public_listings_public l ON l.id=r.listing_id
WHERE r.is_published=true;

REVOKE SELECT (user_id,public_contract_end_date) ON public.apartments FROM anon;
REVOKE SELECT (user_id,apartment_id) ON public.public_listings FROM anon;
REVOKE SELECT (user_id) ON public.public_owner_sites FROM anon;
GRANT SELECT ON public.public_listings_public,public.public_owner_sites_public,public.public_guest_reviews TO anon,authenticated;

REVOKE TRUNCATE,REFERENCES,TRIGGER ON public.agenda_events,public.personal_agenda_events FROM authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.agenda_events,public.personal_agenda_events TO authenticated;

CREATE OR REPLACE FUNCTION private.mfa_access_allowed()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
 WITH current_identity AS (
  SELECT (SELECT auth.uid()) AS uid,coalesce((SELECT auth.jwt())->>'aal','aal1') AS aal
 )
 SELECT CASE WHEN current_identity.uid IS NULL THEN false
  WHEN current_identity.aal='aal2' THEN true
  ELSE NOT EXISTS(SELECT 1 FROM auth.mfa_factors f WHERE f.user_id=current_identity.uid AND f.status='verified')
 END FROM current_identity;
$function$;

-- Verified guest flow is the only insert path; owners retain moderation controls.
REVOKE INSERT ON public.guest_reviews FROM authenticated;
GRANT SELECT,UPDATE,DELETE ON public.guest_reviews TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_guest_review_atomic(p_token_hash text,p_rating smallint,p_comment text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE v_token public.guest_review_tokens%rowtype; v_booking public.bookings%rowtype; v_checkout date; v_status text;
BEGIN
 IF p_rating IS NULL OR p_rating<1 OR p_rating>5 THEN RETURN 'invalid_rating'; END IF;
 SELECT * INTO v_token FROM public.guest_review_tokens WHERE token_hash=p_token_hash FOR UPDATE;
 IF NOT FOUND OR v_token.used_at IS NOT NULL OR v_token.expires_at<=now() THEN RETURN 'invalid_or_used'; END IF;
 SELECT * INTO v_booking FROM public.bookings b WHERE b.user_id=v_token.owner_user_id AND b.id=v_token.booking_id AND b.deleted=false;
 IF NOT FOUND THEN RETURN 'booking_not_eligible'; END IF;
 v_checkout:=public.try_parse_iso_date(v_booking.data->>'checkout');
 v_status:=lower(coalesce(v_booking.data->>'status',''));
 IF v_checkout IS NULL OR v_checkout>(now() AT TIME ZONE 'America/Guadeloupe')::date
  OR coalesce(v_booking.data->>'icalManaged','false')='true'
  OR v_status IN ('annulation','annulé','annule','option','indisponible','nemeconcerne','ne me concerne pas')
  OR NOT EXISTS(SELECT 1 FROM public.public_listings l WHERE l.id=v_token.listing_id AND l.user_id=v_token.owner_user_id AND l.apartment_id=v_booking.data->>'apartmentId')
 THEN RETURN 'booking_not_eligible'; END IF;
 IF EXISTS(SELECT 1 FROM public.guest_reviews WHERE user_id=v_token.owner_user_id AND booking_id=v_token.booking_id) THEN
  UPDATE public.guest_review_tokens SET used_at=now() WHERE id=v_token.id; RETURN 'already_reviewed';
 END IF;
 INSERT INTO public.guest_reviews(user_id,listing_id,booking_id,rating,comment,display_name,is_published)
 VALUES(v_token.owner_user_id,v_token.listing_id,v_token.booking_id,p_rating,coalesce(p_comment,''),coalesce(nullif(v_token.guest_name,''),'Voyageur'),false);
 UPDATE public.guest_review_tokens SET used_at=now() WHERE id=v_token.id;
 RETURN 'success';
EXCEPTION WHEN unique_violation THEN RETURN 'already_reviewed';
END;$function$;

-- Per-user manual calendar sync cooldown; cron batches bypass this quota.
CREATE TABLE IF NOT EXISTS private.calendar_sync_manual_limits(
 user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
 last_requested_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.calendar_sync_manual_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.calendar_sync_manual_limits FROM PUBLIC,anon,authenticated;
GRANT ALL ON private.calendar_sync_manual_limits TO service_role;

CREATE OR REPLACE FUNCTION public.claim_manual_calendar_sync(p_user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
BEGIN
 IF p_user_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.user_profiles p WHERE p.user_id=p_user_id AND p.status='approved') THEN RETURN false; END IF;
 INSERT INTO private.calendar_sync_manual_limits(user_id,last_requested_at) VALUES(p_user_id,now())
 ON CONFLICT(user_id) DO UPDATE SET last_requested_at=excluded.last_requested_at
 WHERE private.calendar_sync_manual_limits.last_requested_at<=now()-interval '10 minutes';
 RETURN FOUND;
END;$function$;
REVOKE ALL ON FUNCTION public.claim_manual_calendar_sync(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_manual_calendar_sync(uuid) TO service_role;

-- Generate a unique cron-only credential in Vault; never place it in source control.
DO $
DECLARE v_secret text;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM vault.secrets WHERE name='cron_sync_calendars_secret') THEN
  v_secret:=encode(extensions.gen_random_bytes(32),'hex');
  PERFORM vault.create_secret(v_secret,'cron_sync_calendars_secret','Dedicated credential for the sync-calendars pg_cron job');
 END IF;
END $;

CREATE OR REPLACE FUNCTION public.verify_calendar_sync_cron_secret(p_secret text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
 SELECT p_secret IS NOT NULL AND EXISTS(
  SELECT 1 FROM vault.decrypted_secrets s WHERE s.name='cron_sync_calendars_secret'
   AND extensions.digest(s.decrypted_secret,'sha256')=extensions.digest(p_secret,'sha256')
 );
$function$;
REVOKE ALL ON FUNCTION public.verify_calendar_sync_cron_secret(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.verify_calendar_sync_cron_secret(text) TO service_role;

DO $
DECLARE v_job_id bigint;
BEGIN
 SELECT jobid INTO v_job_id FROM cron.job WHERE jobname='sync-calendars-hourly' LIMIT 1;
 IF v_job_id IS NOT NULL THEN PERFORM cron.unschedule(v_job_id); END IF;
 PERFORM cron.schedule('sync-calendars-hourly','*/15 * * * *',$command$
  select net.http_post(
   url := 'https://pezxvjollptmwmadykfk.supabase.co/functions/v1/sync-calendars',
   headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',
    (select decrypted_secret from vault.decrypted_secrets where name='cron_sync_calendars_secret')),
   body := '{}'::jsonb,timeout_milliseconds := 120000
  );
 $command$);
END $;

-- Keep the auth trigger in the replayable migration chain.
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='auth.users'::regclass AND tgname='on_auth_user_created' AND NOT tgisinternal) THEN
  CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
 END IF;
END $$;
