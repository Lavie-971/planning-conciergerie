-- The baseline dump inherited permissive default grants from the source database.
-- Keep existing explicit public read paths intact, but make future public objects private
-- by default. Migrations must explicitly grant only the access they need.

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON SEQUENCES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL ON FUNCTIONS FROM anon, authenticated;

-- These sequences only back internal rate-limit / SaaS telemetry tables.
-- Anonymous callers use validated RPCs and must never access sequence state directly.
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
