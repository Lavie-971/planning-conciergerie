create or replace function public.get_public_listing_availability(
  p_listing_id uuid,
  p_from date,
  p_to date
) returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
  v_apartment text;
  v_site_enabled boolean;
  v_ranges jsonb;
begin
  if p_from is null or p_to is null or p_to <= p_from then
    raise exception 'Période invalide';
  end if;

  select l.user_id, l.apartment_id, s.site_enabled
    into v_owner, v_apartment, v_site_enabled
  from public.public_listings l
  join public.public_owner_sites s
    on s.user_id = l.user_id and s.site_slug = l.site_slug
  where l.id = p_listing_id
    and l.is_published = true;

  if v_owner is null or v_site_enabled is distinct from true then
    raise exception 'Logement non disponible';
  end if;

  select coalesce(jsonb_agg(x.item), '[]'::jsonb)
    into v_ranges
  from (
    select jsonb_build_object(
      'start', b.data->>'checkin',
      'end', b.data->>'checkout',
      'kind', 'booking'
    ) as item
    from public.bookings b
    where b.user_id = v_owner
      and b.deleted = false
      and b.data->>'apartmentId' = v_apartment
      and b.data->>'status' in ('indisponible','option','arrhes','paye')
      and nullif(b.data->>'checkin','') is not null
      and nullif(b.data->>'checkout','') is not null
      and (b.data->>'checkin')::date < p_to
      and (b.data->>'checkout')::date > p_from

    union all

    select jsonb_build_object(
      'start', r.checkin::text,
      'end', r.checkout::text,
      'kind', 'request'
    ) as item
    from public.public_booking_requests r
    where r.owner_user_id = v_owner
      and r.apartment_id = v_apartment
      and r.status = 'pending'
      and r.expires_at > now()
      and r.checkin < p_to
      and r.checkout > p_from
  ) x;

  return jsonb_build_object('ranges', v_ranges);
end;
$$;

create or replace function public.create_public_booking_request(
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
) returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_owner uuid;
  v_apartment text;
  v_site_slug text;
  v_site_enabled boolean;
  v_request_id uuid;
begin
  if p_checkin is null or p_checkout is null or p_checkout <= p_checkin then
    raise exception 'Dates de séjour invalides';
  end if;
  if length(trim(coalesce(p_guest_name,''))) < 2
     or length(trim(coalesce(p_guest_email,''))) < 5
     or position('@' in p_guest_email) = 0 then
    raise exception 'Nom et adresse e-mail valides obligatoires';
  end if;
  if coalesce(p_adults,0) < 1 or coalesce(p_children,0) < 0 or coalesce(p_babies,0) < 0 then
    raise exception 'Nombre de voyageurs invalide';
  end if;

  select l.user_id, l.apartment_id, l.site_slug, s.site_enabled
    into v_owner, v_apartment, v_site_slug, v_site_enabled
  from public.public_listings l
  join public.public_owner_sites s
    on s.user_id = l.user_id and s.site_slug = l.site_slug
  join public.apartments a
    on a.user_id = l.user_id and a.id = l.apartment_id and a.deleted = false
  where l.id = p_listing_id
    and l.is_published = true;

  if v_owner is null or v_site_enabled is distinct from true then
    raise exception 'Ce logement ne reçoit pas de demandes actuellement';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_owner::text || ':' || v_apartment, 0));

  update public.public_booking_requests
     set status = 'expired', updated_at = now()
   where owner_user_id = v_owner
     and apartment_id = v_apartment
     and status = 'pending'
     and expires_at <= now();

  if exists (
    select 1
    from public.bookings b
    where b.user_id = v_owner
      and b.deleted = false
      and b.data->>'apartmentId' = v_apartment
      and b.data->>'status' in ('indisponible','option','arrhes','paye')
      and nullif(b.data->>'checkin','') is not null
      and nullif(b.data->>'checkout','') is not null
      and (b.data->>'checkin')::date < p_checkout
      and (b.data->>'checkout')::date > p_checkin
  ) then
    raise exception 'Ces dates ne sont plus disponibles';
  end if;

  if exists (
    select 1
    from public.public_booking_requests r
    where r.owner_user_id = v_owner
      and r.apartment_id = v_apartment
      and r.status = 'pending'
      and r.expires_at > now()
      and r.checkin < p_checkout
      and r.checkout > p_checkin
  ) then
    raise exception 'Une autre demande est déjà en attente sur ces dates';
  end if;

  insert into public.public_booking_requests (
    owner_user_id, listing_id, apartment_id, site_slug,
    guest_name, guest_email, guest_phone, checkin, checkout,
    adults, children, babies, message
  ) values (
    v_owner, p_listing_id, v_apartment, v_site_slug,
    trim(p_guest_name), lower(trim(p_guest_email)), trim(coalesce(p_guest_phone,'')),
    p_checkin, p_checkout, coalesce(p_adults,1), coalesce(p_children,0),
    coalesce(p_babies,0), trim(coalesce(p_message,''))
  )
  returning id into v_request_id;

  return jsonb_build_object('ok', true, 'request_id', v_request_id, 'status', 'pending');
end;
$$;

create or replace function public.decide_public_booking_request(
  p_request_id uuid,
  p_actor_user_id uuid,
  p_action text,
  p_decision_note text default ''
) returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_request public.public_booking_requests%rowtype;
  v_booking_id text;
begin
  if p_action not in ('accept','reject') then
    raise exception 'Décision invalide';
  end if;

  select * into v_request
  from public.public_booking_requests
  where id = p_request_id
    and owner_user_id = p_actor_user_id
  for update;

  if not found then
    raise exception 'Demande introuvable ou accès non autorisé';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(v_request.owner_user_id::text || ':' || v_request.apartment_id, 0));

  if v_request.status <> 'pending' then
    raise exception 'Cette demande a déjà été traitée';
  end if;

  if v_request.expires_at <= now() then
    update public.public_booking_requests
       set status = 'expired', updated_at = now()
     where id = p_request_id;
    return jsonb_build_object('ok', false, 'status', 'expired', 'message', 'Cette demande a expiré');
  end if;

  if p_action = 'reject' then
    update public.public_booking_requests
       set status = 'rejected',
           decision_note = trim(coalesce(p_decision_note,'')),
           decided_at = now(),
           updated_at = now()
     where id = p_request_id;
    return jsonb_build_object('ok', true, 'status', 'rejected');
  end if;

  if exists (
    select 1
    from public.bookings b
    where b.user_id = v_request.owner_user_id
      and b.deleted = false
      and b.data->>'apartmentId' = v_request.apartment_id
      and b.data->>'status' in ('indisponible','option','arrhes','paye')
      and nullif(b.data->>'checkin','') is not null
      and nullif(b.data->>'checkout','') is not null
      and (b.data->>'checkin')::date < v_request.checkout
      and (b.data->>'checkout')::date > v_request.checkin
  ) then
    raise exception 'Les dates ont été prises depuis la demande. La réservation n’a pas été créée.';
  end if;

  v_booking_id := gen_random_uuid()::text;

  insert into public.bookings (user_id, id, data, deleted, updated_at)
  values (
    v_request.owner_user_id,
    v_booking_id,
    jsonb_build_object(
      'id', v_booking_id,
      'apartmentId', v_request.apartment_id,
      'client', v_request.guest_name,
      'phone', v_request.guest_phone,
      'checkin', v_request.checkin::text,
      'checkout', v_request.checkout::text,
      'adults', v_request.adults,
      'children', v_request.children,
      'babies', v_request.babies,
      'status', 'option',
      'source', 'direct',
      'notes', concat('Demande acceptée depuis le site ', v_request.site_slug,
                      '. E-mail : ', v_request.guest_email,
                      case when v_request.message <> '' then '. Message : ' || v_request.message else '' end),
      'total', null,
      'pricePerNight', null
    ),
    false,
    now()
  );

  update public.public_booking_requests
     set status = 'accepted',
         booking_id = v_booking_id,
         decision_note = trim(coalesce(p_decision_note,'')),
         decided_at = now(),
         updated_at = now()
   where id = p_request_id;

  return jsonb_build_object('ok', true, 'status', 'accepted', 'booking_id', v_booking_id);
end;
$$;

revoke all on function public.get_public_listing_availability(uuid,date,date) from public, anon, authenticated;
revoke all on function public.create_public_booking_request(uuid,text,text,text,date,date,integer,integer,integer,text) from public, anon, authenticated;
revoke all on function public.decide_public_booking_request(uuid,uuid,text,text) from public, anon, authenticated;

grant execute on function public.get_public_listing_availability(uuid,date,date) to service_role;
grant execute on function public.create_public_booking_request(uuid,text,text,text,date,date,integer,integer,integer,text) to service_role;
grant execute on function public.decide_public_booking_request(uuid,uuid,text,text) to service_role;
