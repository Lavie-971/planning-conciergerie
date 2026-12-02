-- Apply the optional-MFA guard to private Storage objects as well as Postgres tables.
-- The policy is scoped to the private image bucket; public listing behaviour is unchanged.

CREATE POLICY "site images private MFA guard"
ON storage.objects
AS RESTRICTIVE
FOR ALL
TO authenticated
USING (
  bucket_id <> 'site-images-private'
  OR private.mfa_access_allowed()
)
WITH CHECK (
  bucket_id <> 'site-images-private'
  OR private.mfa_access_allowed()
);
