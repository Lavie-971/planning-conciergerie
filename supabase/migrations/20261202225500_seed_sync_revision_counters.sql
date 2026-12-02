-- Seed revision counters from the existing rows once; subsequent row changes are trigger-maintained.
UPDATE private.sync_revision_state
SET bookings_revision = (SELECT count(*) FROM public.bookings),
    apartments_revision = (SELECT count(*) FROM public.apartments),
    updated_at = now()
WHERE singleton = true;
