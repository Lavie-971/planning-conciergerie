drop policy if exists "No direct client access to guest review tokens" on public.guest_review_tokens;
create policy "No direct client access to guest review tokens"
  on public.guest_review_tokens
  for all to anon, authenticated
  using (false)
  with check (false);
