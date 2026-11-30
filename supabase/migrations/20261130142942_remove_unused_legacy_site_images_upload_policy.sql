BEGIN;
-- The application uploads only to site-images-private. The legacy bucket is read/migrated
-- by the service-role Edge Function and currently contains no objects.
DROP POLICY IF EXISTS "Site owners can upload their own site images" ON storage.objects;
COMMIT;
