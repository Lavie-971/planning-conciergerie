create or replace function public.submit_guest_review_atomic(
  p_token_hash text,
  p_rating smallint,
  p_comment text
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token public.guest_review_tokens%rowtype;
begin
  if p_rating < 1 or p_rating > 5 then return 'invalid_rating'; end if;
  select * into v_token
  from public.guest_review_tokens
  where token_hash = p_token_hash
  for update;
  if not found or v_token.used_at is not null or v_token.expires_at <= now() then
    return 'invalid_or_used';
  end if;
  if exists (
    select 1 from public.guest_reviews
    where user_id = v_token.owner_user_id and booking_id = v_token.booking_id
  ) then
    update public.guest_review_tokens set used_at = now() where id = v_token.id;
    return 'already_reviewed';
  end if;
  insert into public.guest_reviews(
    user_id, listing_id, booking_id, rating, comment, display_name, is_published
  ) values (
    v_token.owner_user_id, v_token.listing_id, v_token.booking_id,
    p_rating, coalesce(p_comment,''), coalesce(nullif(v_token.guest_name,''),'Voyageur'), false
  );
  update public.guest_review_tokens set used_at = now() where id = v_token.id;
  return 'success';
exception when unique_violation then
  return 'already_reviewed';
end;
$$;
revoke all on function public.submit_guest_review_atomic(text,smallint,text) from public, anon, authenticated;
grant execute on function public.submit_guest_review_atomic(text,smallint,text) to service_role;
create index if not exists guest_review_tokens_booking_active_idx
  on public.guest_review_tokens(owner_user_id, booking_id, expires_at desc)
  where used_at is null;
