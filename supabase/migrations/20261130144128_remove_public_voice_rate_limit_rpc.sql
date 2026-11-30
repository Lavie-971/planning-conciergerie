BEGIN;
-- The Edge Function now calls the service-role-only UUID-argument RPC.
-- Remove the legacy SECURITY DEFINER function that was callable by authenticated users.
DROP FUNCTION IF EXISTS public.consume_voice_assistant_rate_limit();
COMMIT;
