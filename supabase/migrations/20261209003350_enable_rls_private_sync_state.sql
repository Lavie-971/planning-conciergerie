-- Defense in depth for private calendar synchronization state.
-- These tables remain inaccessible to anon/authenticated/service_role; privileged
-- SECURITY DEFINER functions owned by postgres continue to access them.
ALTER TABLE private.calendar_sync_cursor ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.sync_revision_state ENABLE ROW LEVEL SECURITY;
