-- Close the MFA bypasses in privileged RPCs.
-- Users without a verified MFA factor retain the existing AAL1 experience.
-- Users with a verified factor must use an AAL2 session.

CREATE OR REPLACE FUNCTION private.admin_set_user_status(target_user_id uuid, new_status text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT private.mfa_access_allowed() THEN
    RAISE EXCEPTION 'Vérification multifacteur requise' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Accès administrateur requis' USING ERRCODE = '42501';
  END IF;

  IF new_status NOT IN ('approved','rejected','paused') THEN
    RAISE EXCEPTION 'Statut invalide' USING ERRCODE = '22023';
  END IF;

  UPDATE public.user_profiles
  SET status = new_status, updated_at = now()
  WHERE user_id = target_user_id AND role = 'user';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Utilisateur introuvable' USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION private.owner_portal_create_link(target_apartment_id text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_email text;
  v_token text;
BEGIN
  IF NOT private.mfa_access_allowed() THEN
    RAISE EXCEPTION 'Vérification multifacteur requise' USING ERRCODE = '42501';
  END IF;

  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Compte approuvé requis' USING ERRCODE = '42501';
  END IF;

  SELECT nullif(lower(trim(a.data->>'ownerEmail')), '')
    INTO v_email
  FROM public.apartments a
  WHERE a.user_id = auth.uid()
    AND a.id = target_apartment_id
    AND a.deleted = false;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Logement introuvable' USING ERRCODE = 'P0002';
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
$function$;

CREATE OR REPLACE FUNCTION private.owner_portal_revoke_link(target_apartment_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_email text;
BEGIN
  IF NOT private.mfa_access_allowed() THEN
    RAISE EXCEPTION 'Vérification multifacteur requise' USING ERRCODE = '42501';
  END IF;

  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_profiles
    WHERE user_id = auth.uid() AND status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Compte approuvé requis' USING ERRCODE = '42501';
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
$function$;
