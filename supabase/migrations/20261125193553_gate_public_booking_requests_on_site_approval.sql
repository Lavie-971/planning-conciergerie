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
)
returns jsonb
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_owner uuid;
  v_apartment text;
  v_site_slug text;
  v_site_enabled boolean;
  v_site_accepted boolean;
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

  select l.user_id, l.apartment_id, l.site_slug, s.site_enabled,
         (coalesce(p.role,'') = 'admin'
          or s.site_review_status = 'approved'
          or (s.site_review_status = 'draft'
              and coalesce(s.site_review_note,'') like '%Création acceptée par l’administrateur%'))
    into v_owner, v_apartment, v_site_slug, v_site_enabled, v_site_accepted
  from public.public_listings l
  join public.public_owner_sites s
    on s.user_id = l.user_id and s.site_slug = l.site_slug
  join public.apartments a
    on a.user_id = l.user_id and a.id = l.apartment_id and a.deleted = false
  left join public.user_profiles p on p.user_id = l.user_id
  where l.id = p_listing_id
    and l.is_published = true;

  if v_owner is null or v_site_enabled is distinct from true or v_site_accepted is distinct from true then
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
$function$;

create or replace function public.list_manager_public_booking_requests(p_actor_user_id uuid)
returns jsonb
language plpgsql
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_result jsonb;
  v_accepted boolean;
begin
  if p_actor_user_id is null then
    raise exception 'Utilisateur non authentifié';
  end if;

  select exists (
    select 1
    from public.public_owner_sites s
    left join public.user_profiles p on p.user_id = s.user_id
    where s.user_id = p_actor_user_id
      and (
        coalesce(p.role,'') = 'admin'
        or s.site_review_status = 'approved'
        or (s.site_review_status = 'draft'
            and coalesce(s.site_review_note,'') like '%Création acceptée par l’administrateur%')
      )
  ) into v_accepted;

  if not v_accepted then
    return '[]'::jsonb;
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
$function$;
