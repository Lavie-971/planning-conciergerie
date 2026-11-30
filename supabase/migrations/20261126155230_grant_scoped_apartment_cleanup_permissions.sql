grant delete on table public.public_booking_requests to authenticated;
grant delete on table public.owner_access_tokens to authenticated;
grant delete on table public.public_booking_rate_limits to authenticated;

drop policy if exists "Owners delete rate limits for own listings" on public.public_booking_rate_limits;
create policy "Owners delete rate limits for own listings"
on public.public_booking_rate_limits
for delete
to authenticated
using (
  exists (
    select 1
    from public.public_listings l
    join public.user_profiles p on p.user_id = (select auth.uid())
    where l.id = public_booking_rate_limits.listing_id
      and l.user_id = (select auth.uid())
      and p.status = 'approved'
  )
);
