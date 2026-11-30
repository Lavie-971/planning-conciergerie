-- Move privileged implementation functions out of the exposed public schema.
-- Keep stable public RPC names as SECURITY INVOKER wrappers for backward compatibility.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO anon, authenticated;

ALTER FUNCTION public.is_admin() SET SCHEMA private;
ALTER FUNCTION public.admin_set_user_status(uuid, text) SET SCHEMA private;
ALTER FUNCTION public.owner_portal_create_link(text) SET SCHEMA private;
ALTER FUNCTION public.owner_portal_revoke_link(text) SET SCHEMA private;
ALTER FUNCTION public.owner_portal_get(text, integer) SET SCHEMA private;

-- Approved, signed-in users may manage owner links for their own apartments.
-- The SECURITY DEFINER implementation remains private and always scopes rows by auth.uid().
CREATE OR REPLACE FUNCTION private.owner_portal_create_link(target_apartment_id text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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
$function$;

CREATE OR REPLACE FUNCTION private.owner_portal_revoke_link(target_apartment_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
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
$function$;

-- Internal implementations are callable only by the public invoker wrappers
-- and by RLS expressions running for anon/authenticated users where relevant.
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.admin_set_user_status(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.owner_portal_create_link(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.owner_portal_revoke_link(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private.owner_portal_get(text, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION private.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION private.admin_set_user_status(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.owner_portal_create_link(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.owner_portal_revoke_link(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.owner_portal_get(text, integer) TO anon, authenticated;

-- Public API wrappers keep the existing RPC names but no longer run as definer.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.is_admin();
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_user_status(target_user_id uuid, new_status text)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.admin_set_user_status(target_user_id, new_status);
$function$;

CREATE OR REPLACE FUNCTION public.owner_portal_create_link(target_apartment_id text)
RETURNS text
LANGUAGE sql
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.owner_portal_create_link(target_apartment_id);
$function$;

CREATE OR REPLACE FUNCTION public.owner_portal_revoke_link(target_apartment_id text)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.owner_portal_revoke_link(target_apartment_id);
$function$;

CREATE OR REPLACE FUNCTION public.owner_portal_get(target_token text, target_year integer DEFAULT NULL)
RETURNS jsonb
LANGUAGE sql
SECURITY INVOKER
SET search_path TO ''
AS $function$
  SELECT private.owner_portal_get(target_token, target_year);
$function$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_set_user_status(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.owner_portal_create_link(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.owner_portal_revoke_link(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.owner_portal_get(text, integer) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_portal_create_link(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_portal_revoke_link(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.owner_portal_get(text, integer) TO anon, authenticated;
