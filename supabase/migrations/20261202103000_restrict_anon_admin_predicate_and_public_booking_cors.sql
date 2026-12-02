-- Keep the anonymous public pricing read path, but do not expose the admin predicate to anon.
-- Anonymous callers may read active plans only; admin checks belong to authenticated callers.
DROP POLICY IF EXISTS "Active SaaS plans are public" ON public.saas_plans;

CREATE POLICY "Active SaaS plans are public"
  ON public.saas_plans
  FOR SELECT
  TO anon
  USING (is_active = true);

CREATE POLICY "Active SaaS plans and admins can read"
  ON public.saas_plans
  FOR SELECT
  TO authenticated
  USING (is_active = true OR (SELECT private.is_admin()));

REVOKE EXECUTE ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;

-- The public wrapper is not needed by anonymous visitors either.
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
