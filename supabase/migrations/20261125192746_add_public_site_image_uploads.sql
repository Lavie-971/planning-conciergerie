insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-images', 'site-images', true, 8388608, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 8388608, allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif'];

create policy "Site owners can upload their own site images"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'site-images'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
