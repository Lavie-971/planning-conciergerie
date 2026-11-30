-- Optional, idempotent backfill for a new environment after apartments and profiles are imported.
-- This recreates the derived rows inserted by migration 20261125143359.
INSERT INTO public.public_listings (
  user_id, apartment_id, title, location, property_type, max_guests, bedroom_count, display_order
)
SELECT
  a.user_id,
  a.id,
  coalesce(nullif(a.data->>'name',''), 'Logement à découvrir'),
  coalesce(a.data->>'commune','Guadeloupe'),
  coalesce(a.data->>'propertyType',''),
  nullif(a.data->>'maxGuests','')::integer,
  nullif(a.data->>'bedroomCount','')::integer,
  coalesce(nullif(a.data->>'sortOrder','')::integer, 0)
FROM public.apartments a
JOIN public.user_profiles p ON p.user_id = a.user_id
WHERE a.deleted = false AND p.role = 'admin' AND p.status = 'approved'
ON CONFLICT (user_id, apartment_id) DO NOTHING;
