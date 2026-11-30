create or replace function public.guard_public_booking_overlap()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_apartment text;
  v_checkin date;
  v_checkout date;
  v_is_public boolean;
begin
  if new.deleted then
    return new;
  end if;

  v_apartment := new.data->>'apartmentId';
  if v_apartment is null
     or new.data->>'status' not in ('indisponible','option','arrhes','paye')
     or coalesce(new.data->>'checkin','') !~ '^\d{4}-\d{2}-\d{2}$'
     or coalesce(new.data->>'checkout','') !~ '^\d{4}-\d{2}-\d{2}$' then
    return new;
  end if;

  v_checkin := (new.data->>'checkin')::date;
  v_checkout := (new.data->>'checkout')::date;
  if v_checkout <= v_checkin then
    return new;
  end if;

  v_is_public := coalesce(new.data ? 'publicRequestId', false);
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text || ':' || v_apartment, 0));

  if exists (
    select 1
    from public.bookings b
    where b.user_id = new.user_id
      and b.id <> new.id
      and b.deleted = false
      and b.data->>'apartmentId' = v_apartment
      and b.data->>'status' in ('indisponible','option','arrhes','paye')
      and coalesce(b.data->>'checkin','') ~ '^\d{4}-\d{2}-\d{2}$'
      and coalesce(b.data->>'checkout','') ~ '^\d{4}-\d{2}-\d{2}$'
      and (b.data->>'checkin')::date < v_checkout
      and (b.data->>'checkout')::date > v_checkin
      and (v_is_public or coalesce(b.data ? 'publicRequestId', false))
  ) then
    raise exception 'Chevauchement avec une réservation du site : ces dates ne peuvent pas être enregistrées.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_public_booking_overlap on public.bookings;
create trigger trg_guard_public_booking_overlap
before insert or update of data, deleted, user_id
on public.bookings
for each row execute function public.guard_public_booking_overlap();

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
      and coalesce(b.data->>'checkin','') ~ '^\d{4}-\d{2}-\d{2}$'
      and coalesce(b.data->>'checkout','') ~ '^\d{4}-\d{2}-\d{2}$'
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
      'publicRequestId', v_request.id::text,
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

revoke all on function public.decide_public_booking_request(uuid,uuid,text,text) from public, anon, authenticated;
grant execute on function public.decide_public_booking_request(uuid,uuid,text,text) to service_role;
grant all on table public.public_booking_requests to service_role;
