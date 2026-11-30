-- Suspend access to owner portals when the manager account is not approved.
CREATE OR REPLACE FUNCTION private.owner_portal_get(target_token text, target_year integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_link public.owner_access_tokens%rowtype;
  v_year integer := coalesce(target_year, extract(year from now())::integer);
  v_result jsonb;
BEGIN
  IF target_token IS NULL OR target_token !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'Lien invalide ou expiré';
  END IF;

  SELECT * INTO v_link
  FROM public.owner_access_tokens t
  WHERE t.token_hash = extensions.digest(target_token, 'sha256')
    AND t.revoked_at IS NULL
    AND t.expires_at > now()
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Lien invalide ou expiré';
  END IF;

  -- Un compte suspendu ne doit plus exposer son portail propriétaire public.
  IF NOT EXISTS (
    SELECT 1 FROM public.user_profiles p
    WHERE p.user_id = v_link.user_id AND p.status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Lien invalide ou expiré';
  END IF;

  IF v_link.rate_window_started_at <= now() - interval '1 minute' THEN
    UPDATE public.owner_access_tokens
       SET rate_window_started_at = now(), rate_window_count = 1
     WHERE id = v_link.id;
  ELSIF v_link.rate_window_count >= 60 THEN
    RAISE EXCEPTION 'Trop de requêtes. Merci de réessayer dans une minute.';
  ELSE
    UPDATE public.owner_access_tokens
       SET rate_window_count = rate_window_count + 1
     WHERE id = v_link.id;
  END IF;

  SELECT jsonb_build_object(
    'year', v_year,
    'apartments', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id,
        'name', coalesce(a.data->>'name', 'Logement'),
        'propertyType', a.data->>'propertyType',
        'propertyAddress', a.data->>'propertyAddress',
        'bookings', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', b.id,
            'checkin', b.data->>'checkin',
            'checkout', b.data->>'checkout',
            'status', b.data->>'status',
            'source', b.data->>'source',
            'adults', coalesce(nullif(b.data->>'adults','')::integer,0),
            'children', coalesce(nullif(b.data->>'children','')::integer,0),
            'total', coalesce(nullif(b.data->>'total','')::numeric,0),
            'pricePerNight', coalesce(nullif(b.data->>'pricePerNight','')::numeric,0),
            'commissionAmount', nullif(b.data->>'commissionAmount','')::numeric,
            'commissionPercent', nullif(b.data->>'commissionPercent','')::numeric
          ) ORDER BY b.data->>'checkin')
          FROM public.bookings b
          WHERE b.user_id = v_link.user_id
            AND b.deleted = false
            AND b.data->>'apartmentId' = a.id
            AND coalesce(b.data->>'checkin','') < ((v_year + 1)::text || '-01-01')
            AND coalesce(b.data->>'checkout','') >= (v_year::text || '-01-01')
        ), '[]'::jsonb)
      ) ORDER BY a.data->>'name')
      FROM public.apartments a
      WHERE a.user_id = v_link.user_id
        AND a.deleted = false
        AND (
          (v_link.owner_email IS NOT NULL
           AND lower(trim(coalesce(a.data->>'ownerEmail',''))) = v_link.owner_email)
          OR
          (v_link.owner_email IS NULL AND a.id = v_link.apartment_id)
        )
    ), '[]'::jsonb)
  ) INTO v_result;

  IF jsonb_array_length(v_result->'apartments') = 0 THEN
    RAISE EXCEPTION 'Aucun logement associé à ce lien';
  END IF;

  RETURN v_result;
END;
$function$

