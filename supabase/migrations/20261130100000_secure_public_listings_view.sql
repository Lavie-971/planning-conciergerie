-- Keep the public listings view limited to rows allowed by the underlying RLS policies.
-- Only the public photo-crop metadata is additionally granted because the view selects it.
GRANT SELECT (photo_crop) ON TABLE public.public_listings TO anon;

ALTER VIEW public.public_listings_public
  SET (security_invoker = true);
