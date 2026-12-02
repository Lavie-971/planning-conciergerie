-- Optional TOTP MFA guard for authenticated access to application data.
-- Users without a verified TOTP factor keep the existing AAL1 experience.
-- Users with a verified factor must complete MFA (AAL2) before accessing these tables.

CREATE OR REPLACE FUNCTION private.mfa_access_allowed()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN false
    WHEN COALESCE(auth.jwt() ->> 'aal', 'aal1') = 'aal2' THEN true
    ELSE NOT EXISTS (
      SELECT 1
      FROM auth.mfa_factors AS f
      WHERE f.user_id = auth.uid()
        AND f.status = 'verified'
    )
  END;
$function$;

REVOKE ALL ON FUNCTION private.mfa_access_allowed() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.mfa_access_allowed() TO authenticated, service_role;

CREATE POLICY mfa_aal2_guard ON public.agenda_events
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.apartments
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.bookings
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.guest_reviews
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.owner_access_tokens
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.personal_agenda_events
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.public_booking_rate_limits
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.public_booking_requests
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.public_listings
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.public_owner_sites
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.saas_alerts
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.saas_health_checks
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.saas_subscriptions
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.saas_usage_events
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.user_profiles
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());

CREATE POLICY mfa_aal2_guard ON public.user_settings
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (private.mfa_access_allowed())
  WITH CHECK (private.mfa_access_allowed());
