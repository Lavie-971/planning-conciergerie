-- Allow administrators to inspect subscription and usage data through the authenticated client.
CREATE POLICY "Admins read all SaaS subscriptions"
ON public.saas_subscriptions
FOR SELECT
TO authenticated
USING (private.is_admin());

CREATE POLICY "Admins read all SaaS usage events"
ON public.saas_usage_events
FOR SELECT
TO authenticated
USING (private.is_admin());
