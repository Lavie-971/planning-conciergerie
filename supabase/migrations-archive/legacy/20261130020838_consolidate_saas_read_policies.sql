-- Consolide les politiques SELECT SaaS équivalentes sans changer les droits.
-- Avant : deux politiques permissives SELECT sur chaque table.
-- Après : une politique unique avec la même condition logique.
-- Aucun enregistrement ni aucune autre permission ne sont modifiés.

BEGIN;

DROP POLICY IF EXISTS "Admins read all SaaS subscriptions" ON public.saas_subscriptions;
DROP POLICY IF EXISTS "Users read own SaaS subscription" ON public.saas_subscriptions;

CREATE POLICY "Users and admins read SaaS subscriptions"
ON public.saas_subscriptions
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "Admins read all SaaS usage events" ON public.saas_usage_events;
DROP POLICY IF EXISTS "Users read own SaaS usage" ON public.saas_usage_events;

CREATE POLICY "Users and admins read SaaS usage events"
ON public.saas_usage_events
FOR SELECT
TO authenticated
USING (
  user_id = (SELECT auth.uid())
  OR (SELECT private.is_admin())
);

COMMIT;
