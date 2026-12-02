ALTER TABLE public.guest_reviews ADD COLUMN IF NOT EXISTS verified_at timestamptz;

-- Existing rows predate the verified-booking proof; never leave them publicly labelled as verified.
UPDATE public.guest_reviews
SET is_published=false
WHERE is_published=true AND verified_at IS NULL;

CREATE OR REPLACE FUNCTION private.guard_guest_review_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE v_booking public.bookings%rowtype; v_checkout date; v_status text; v_source text;
BEGIN
 IF NEW.is_published IS NOT TRUE THEN RETURN NEW; END IF;
 IF NEW.verified_at IS NULL OR NEW.booking_id IS NULL THEN
  RAISE EXCEPTION 'Seuls les avis déposés via un lien invité vérifié peuvent être publiés';
 END IF;
 SELECT * INTO v_booking FROM public.bookings b
 WHERE b.user_id=NEW.user_id AND b.id=NEW.booking_id AND b.deleted=false;
 IF NOT FOUND THEN RAISE EXCEPTION 'Réservation de vérification introuvable'; END IF;
 v_checkout:=public.try_parse_iso_date(v_booking.data->>'checkout');
 v_status:=lower(coalesce(v_booking.data->>'status',''));
 v_source:=lower(coalesce(v_booking.data->>'source',''));
 IF v_checkout IS NULL OR v_checkout>(now() AT TIME ZONE 'America/Guadeloupe')::date
  OR v_status NOT IN ('arrhes','paye')
  OR coalesce(v_booking.data->>'icalManaged','false')='true'
  OR v_source LIKE '%ical%'
  OR NOT EXISTS(SELECT 1 FROM public.public_listings l WHERE l.id=NEW.listing_id
    AND l.user_id=NEW.user_id AND l.apartment_id=v_booking.data->>'apartmentId')
 THEN RAISE EXCEPTION 'Cet avis ne correspond pas à un séjour terminé et confirmé'; END IF;
 RETURN NEW;
END;$function$;
REVOKE ALL ON FUNCTION private.guard_guest_review_publication() FROM PUBLIC,anon,authenticated;

DROP TRIGGER IF EXISTS guest_reviews_guard_publication ON public.guest_reviews;
CREATE TRIGGER guest_reviews_guard_publication
BEFORE INSERT OR UPDATE OF is_published,booking_id,listing_id,user_id,verified_at
ON public.guest_reviews FOR EACH ROW EXECUTE FUNCTION private.guard_guest_review_publication();

REVOKE UPDATE ON public.guest_reviews FROM authenticated;
GRANT UPDATE(is_published) ON public.guest_reviews TO authenticated;
GRANT SELECT,DELETE ON public.guest_reviews TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_guest_review_atomic(p_token_hash text,p_rating smallint,p_comment text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE
 v_token public.guest_review_tokens%rowtype; v_booking public.bookings%rowtype;
 v_checkout date; v_status text; v_source text;
BEGIN
 IF p_rating IS NULL OR p_rating<1 OR p_rating>5 THEN RETURN 'invalid_rating'; END IF;
 SELECT * INTO v_token FROM public.guest_review_tokens WHERE token_hash=p_token_hash FOR UPDATE;
 IF NOT FOUND OR v_token.used_at IS NOT NULL OR v_token.expires_at<=now() THEN RETURN 'invalid_or_used'; END IF;
 SELECT * INTO v_booking FROM public.bookings b
 WHERE b.user_id=v_token.owner_user_id AND b.id=v_token.booking_id AND b.deleted=false;
 IF NOT FOUND THEN RETURN 'booking_not_eligible'; END IF;
 v_checkout:=public.try_parse_iso_date(v_booking.data->>'checkout');
 v_status:=lower(coalesce(v_booking.data->>'status',''));
 v_source:=lower(coalesce(v_booking.data->>'source',''));
 IF v_checkout IS NULL OR v_checkout>(now() AT TIME ZONE 'America/Guadeloupe')::date
  OR v_status NOT IN ('arrhes','paye')
  OR coalesce(v_booking.data->>'icalManaged','false')='true'
  OR v_source LIKE '%ical%'
  OR NOT EXISTS(SELECT 1 FROM public.public_listings l WHERE l.id=v_token.listing_id
    AND l.user_id=v_token.owner_user_id AND l.apartment_id=v_booking.data->>'apartmentId')
 THEN RETURN 'booking_not_eligible'; END IF;
 IF EXISTS(SELECT 1 FROM public.guest_reviews WHERE user_id=v_token.owner_user_id AND booking_id=v_token.booking_id) THEN
  UPDATE public.guest_review_tokens SET used_at=now() WHERE id=v_token.id; RETURN 'already_reviewed';
 END IF;
 INSERT INTO public.guest_reviews(user_id,listing_id,booking_id,rating,comment,display_name,is_published,verified_at)
 VALUES(v_token.owner_user_id,v_token.listing_id,v_token.booking_id,p_rating,coalesce(p_comment,''),
  coalesce(nullif(v_token.guest_name,''),'Voyageur'),false,now());
 UPDATE public.guest_review_tokens SET used_at=now() WHERE id=v_token.id;
 RETURN 'success';
EXCEPTION WHEN unique_violation THEN RETURN 'already_reviewed';
END;$function$;
