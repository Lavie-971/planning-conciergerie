create or replace function public.consume_public_booking_rate_limit(p_ip_hash text, p_listing_id uuid)
returns jsonb
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_recent integer;
  v_daily integer;
begin
  if p_ip_hash is null or length(p_ip_hash) < 32 or p_listing_id is null then
    raise exception 'Paramètres de limitation invalides';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash || ':' || p_listing_id::text, 918273));

  delete from public.public_booking_rate_limits
   where created_at < now() - interval '24 hours';

  select count(*) into v_recent
    from public.public_booking_rate_limits
   where ip_hash = p_ip_hash and listing_id = p_listing_id
     and created_at > now() - interval '15 minutes';

  select count(*) into v_daily
    from public.public_booking_rate_limits
   where ip_hash = p_ip_hash and listing_id = p_listing_id
     and created_at > now() - interval '24 hours';

  if v_recent >= 10 then
    return jsonb_build_object('allowed', false, 'retry_after_seconds', 900, 'reason', 'short_window');
  end if;
  if v_daily >= 30 then
    return jsonb_build_object('allowed', false, 'retry_after_seconds', 86400, 'reason', 'daily_limit');
  end if;

  insert into public.public_booking_rate_limits(ip_hash, listing_id)
  values (p_ip_hash, p_listing_id);

  return jsonb_build_object('allowed', true, 'remaining_15m', 9 - v_recent, 'remaining_24h', 29 - v_daily);
end;
$function$;

create or replace function public.submit_public_booking_request(
  p_ip_hash text,
  p_listing_id uuid,
  p_guest_name text,
  p_guest_email text,
  p_guest_phone text,
  p_checkin date,
  p_checkout date,
  p_adults integer default 1,
  p_children integer default 0,
  p_babies integer default 0,
  p_message text default ''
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

revoke all on function public.submit_public_booking_request(text,uuid,text,text,text,date,date,integer,integer,integer,text) from public, anon, authenticated;
grant execute on function public.submit_public_booking_request(text,uuid,text,text,text,date,date,integer,integer,integer,text) to service_role;

delete from public.public_booking_rate_limits
 where listing_id = 'cea9e087-3649-4470-9ba2-2b19831bcd8a'::uuid
   and created_at > now() - interval '24 hours';
