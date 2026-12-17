-- Require a declaration at signup. Enable this Before User Created hook in Auth
-- after installing the function (see config.toml). This is a self-declaration only.
create or replace function public.check_sate_cha_signup(event jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when event #> '{user,user_metadata,sate_cha_eligible}' = 'true'::jsonb
      and coalesce(event #>> '{user,email}', '') <> ''
    then '{}'::jsonb
    else '{"error":{"http_code":403,"message":"Please confirm eligibility in the Sate Cha signup form."}}'::jsonb
  end;
$$;

revoke execute on function public.check_sate_cha_signup(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.check_sate_cha_signup(jsonb) to supabase_auth_admin;

-- Check the session at insert time without adding an account identifier to the row.
-- Keep the random device ID and the public view's existing verification logic.
drop policy if exists "anyone can add a report" on public.reports;
drop policy if exists "members can add a report" on public.reports;
create policy "members can add a report" on public.reports
  for insert to authenticated
  with check (
    (select auth.uid()) is not null
    and (select auth.jwt() ->> 'is_anonymous') = 'false'
    and created_at between now() - interval '1 minute' and now() + interval '1 minute'
  );

revoke insert on public.reports from anon;
grant insert on public.reports to authenticated;
