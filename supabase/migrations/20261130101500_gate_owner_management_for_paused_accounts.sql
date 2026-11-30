-- Bloque aussi les accès directs aux données de gestion d'un compte en pause.
-- Les données restent conservées et redeviennent accessibles après réactivation.
-- Les administrateurs conservent leur accès de gestion.

BEGIN;

DROP POLICY IF EXISTS "Owners read own site settings" ON public.public_owner_sites;
CREATE POLICY "Owners read own site settings"
ON public.public_owner_sites
FOR SELECT
TO authenticated
USING (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "Owners update own site settings" ON public.public_owner_sites;
CREATE POLICY "Owners update own site settings"
ON public.public_owner_sites
FOR UPDATE
TO authenticated
USING (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
)
WITH CHECK (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "Owners delete own site settings" ON public.public_owner_sites;
CREATE POLICY "Owners delete own site settings"
ON public.public_owner_sites
FOR DELETE
TO authenticated
USING (
  (user_id = (SELECT auth.uid()) AND private.is_user_approved(user_id))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "Managers can read their own public booking requests" ON public.public_booking_requests;
CREATE POLICY "Managers can read their own public booking requests"
ON public.public_booking_requests
FOR SELECT
TO authenticated
USING (
  (owner_user_id = (SELECT auth.uid()) AND private.is_user_approved(owner_user_id))
  OR (SELECT private.is_admin())
);

DROP POLICY IF EXISTS "Owners delete their public booking requests" ON public.public_booking_requests;
CREATE POLICY "Owners delete their public booking requests"
ON public.public_booking_requests
FOR DELETE
TO authenticated
USING (
  (owner_user_id = (SELECT auth.uid()) AND private.is_user_approved(owner_user_id))
  OR (SELECT private.is_admin())
);

COMMIT;
