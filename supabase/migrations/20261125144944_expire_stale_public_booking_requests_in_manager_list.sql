create or replace function public.list_manager_public_booking_requests(
  p_actor_user_id uuid
) returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if p_actor_user_id is null then
    raise exception 'Utilisateur non authentifié';
  end if;

  update public.public_booking_requests
     set status = 'expired', updated_at = now()
   where owner_user_id = p_actor_user_id
     and status = 'pending'
     and expires_at <= now();

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r.id,
      'listing_id', r.listing_id,
      'apartment_id', r.apartment_id,
      'site_slug', r.site_slug,
      'listing_title', l.title,
      'guest_name', r.guest_name,
      'guest_email', r.guest_email,
      'guest_phone', r.guest_phone,
      'checkin', r.checkin,
      'checkout', r.checkout,
      'adults', r.adults,
      'children', r.children,
      'babies', r.babies,
      'message', r.message,
      'status', r.status,
      'decision_note', r.decision_note,
      'expires_at', r.expires_at,
      'created_at', r.created_at
    ) order by r.created_at desc
  ), '[]'::jsonb)
  into v_result
  from public.public_booking_requests r
  left join public.public_listings l on l.id = r.listing_id
  where r.owner_user_id = p_actor_user_id;

  return v_result;
end;
$$;

revoke all on function public.list_manager_public_booking_requests(uuid) from public, anon, authenticated;
grant execute on function public.list_manager_public_booking_requests(uuid) to service_role;
