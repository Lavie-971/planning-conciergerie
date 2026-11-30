create or replace function public.submit_public_booking_request(
  p_ip_hash text, p_listing_id uuid, p_guest_name text, p_guest_email text,
  p_guest_phone text, p_checkin date, p_checkout date,
  p_adults integer default 1, p_children integer default 0,
  p_babies integer default 0, p_message text default ''
)
returns jsonb
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_limit jsonb;
  v_result jsonb;
begin
  v_limit := public.consume_public_booking_rate_limit(p_ip_hash, p_listing_id);
  if coalesce((v_limit->>'allowed')::boolean, false) is not true then
    return jsonb_build_object(
      'rate_limited', true,
      'error', 'Trop de demandes ont été envoyées récemment. Réessaie un peu plus tard.',
      'retry_after_seconds', coalesce((v_limit->>'retry_after_seconds')::integer, 900)
    );
  end if;
  v_result := public.create_public_booking_request(
    p_listing_id, p_guest_name, p_guest_email, p_guest_phone,
    p_checkin, p_checkout, p_adults, p_children, p_babies, p_message
  );
  return v_result;
exception when others then
  return jsonb_build_object('error', sqlerrm);
end;
$function$;
