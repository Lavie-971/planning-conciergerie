-- Future-proof authenticated administration of SaaS plan definitions.
-- Public read access to active plans remains unchanged; only authenticated writes are gated.

CREATE POLICY "mfa_aal2_guard"
ON public.saas_plans
AS RESTRICTIVE
FOR ALL
TO authenticated
USING (private.mfa_access_allowed())
WITH CHECK (private.mfa_access_allowed());
