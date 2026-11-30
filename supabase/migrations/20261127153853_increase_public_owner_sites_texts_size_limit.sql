alter table public.public_owner_sites drop constraint if exists public_owner_sites_texts_size;
alter table public.public_owner_sites add constraint public_owner_sites_texts_size check (octet_length(site_texts::text) <= 200000);
