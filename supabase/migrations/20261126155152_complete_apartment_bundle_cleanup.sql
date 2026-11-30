create or replace function public.delete_apartment_bundle(target_apartment_id text)
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $function$
declare
  v_user_id uuid := auth.uid();
  v_booking_count integer := 0;
  v_agenda_count integer := 0;
  v_personal_agenda_count integer := 0;
  v_request_count integer := 0;
  v_listing_count integer := 0;
  v_token_count integer := 0;
  v_rate_limit_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentification requise.';
  end if;

  if target_apartment_id is null or length(trim(target_apartment_id)) = 0 then
    raise exception 'Logement invalide.';
  end if;

  if not exists (
    select 1 from public.apartments a
    where a.user_id = v_user_id and a.id = target_apartment_id and a.deleted = false
  ) then
    raise exception 'Ce logement est introuvable ou ne vous appartient pas.';
  end if;

  -- Capture listing IDs while ownership and apartment linkage are still present.
  delete from public.public_booking_requests r
  where r.owner_user_id = v_user_id
    and (
      r.apartment_id = target_apartment_id
      or r.listing_id in (
        select l.id from public.public_listings l
        where l.user_id = v_user_id and l.apartment_id = target_apartment_id
      )
    );
  get diagnostics v_request_count = row_count;

  delete from public.public_booking_rate_limits rl
  where rl.listing_id in (
    select l.id from public.public_listings l
    where l.user_id = v_user_id and l.apartment_id = target_apartment_id
  );
  get diagnostics v_rate_limit_count = row_count;

  delete from public.owner_access_tokens t
  where t.user_id = v_user_id and t.apartment_id = target_apartment_id;
  get diagnostics v_token_count = row_count;

  delete from public.agenda_events e
  where e.user_id = v_user_id and e.apartment_id = target_apartment_id;
  get diagnostics v_agenda_count = row_count;

  delete from public.personal_agenda_events e
  where e.user_id = v_user_id
    and (
      e.data ->> 'apartmentId' = target_apartment_id
      or e.data ->> 'apartment_id' = target_apartment_id
    );
  get diagnostics v_personal_agenda_count = row_count;

  delete from public.bookings b
  where b.user_id = v_user_id and b.data ->> 'apartmentId' = target_apartment_id;
  get diagnostics v_booking_count = row_count;

  delete from public.public_listings l
  where l.user_id = v_user_id and l.apartment_id = target_apartment_id;
  get diagnostics v_listing_count = row_count;

  delete from public.apartments a
  where a.user_id = v_user_id and a.id = target_apartment_id;

  return jsonb_build_object(
    'ok', true,
    'bookings_deleted', v_booking_count,
    'agenda_events_deleted', v_agenda_count,
    'personal_agenda_events_deleted', v_personal_agenda_count,
    'booking_requests_deleted', v_request_count,
    'rate_limits_deleted', v_rate_limit_count,
    'listings_deleted', v_listing_count,
    'owner_tokens_deleted', v_token_count
  );
end;
$function$;

revoke all on function public.delete_apartment_bundle(text) from public, anon;
grant execute on function public.delete_apartment_bundle(text) to authenticated;
