-- Evidence photos for reports (decided 17 Dec: real upload, never public).
-- Private bucket: signed-in members can add a photo to a report made in the last
-- 10 minutes. No select, update or delete policy, so nobody can read photos through
-- the app or the API. Only the project owner can see them, in the Supabase dashboard.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidence', 'evidence', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

-- The reports table has no select policy, so the upload check asks this function.
create or replace function public.report_accepts_evidence(report_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.reports r
    where r.id::text = report_id
      and r.created_at > now() - interval '10 minutes'
  );
$$;
revoke execute on function public.report_accepts_evidence(text) from public, anon;
grant execute on function public.report_accepts_evidence(text) to authenticated;

-- Path: reports/<report id>/<random id>.jpg
drop policy if exists "members can add evidence to a new report" on storage.objects;
create policy "members can add evidence to a new report" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and (select auth.jwt() ->> 'is_anonymous') = 'false'
    and name ~ '^reports/[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and public.report_accepts_evidence((storage.foldername(name))[2])
  );

-- Keep photos unlinked from accounts, like report rows: drop the uploader's ID.
create or replace function public.evidence_drop_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.bucket_id = 'evidence' then
    new.owner := null;
    new.owner_id := null;
  end if;
  return new;
end;
$$;
drop trigger if exists evidence_drop_owner on storage.objects;
create trigger evidence_drop_owner before insert on storage.objects
  for each row execute function public.evidence_drop_owner();
