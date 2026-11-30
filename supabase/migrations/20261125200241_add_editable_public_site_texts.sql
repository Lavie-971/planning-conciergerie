alter table public.public_owner_sites add column if not exists site_texts jsonb not null default '{}'::jsonb;
