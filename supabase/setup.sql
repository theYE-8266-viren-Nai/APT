-- Sate Cha database setup: reports, approximate locations, comments and signup.
-- Paste the whole file into the Supabase SQL editor and press Run. Safe to run again.
-- Then configure Auth as described in supabase/README.md.

-- Anonymous incident reports. Run once in the Supabase SQL editor.
-- Raw rows (with the random device id) are never readable by the app.
-- The app reads reports_public, which drops the device id and works out "verified" in the database.

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  zone_id text not null check (char_length(zone_id) between 1 and 120),
  category text not null check (category in ('verbal', 'following', 'physical')),
  time_of_day text not null check (time_of_day in ('morning', 'afternoon', 'evening', 'night')),
  device_id text not null check (char_length(device_id) between 8 and 64),
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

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

-- Approximate report locations. Run once in the Supabase SQL editor, after 20261217_reports.sql.
-- The app snaps a tapped point to the centre of a 0.0015-degree grid cell (about 165 m) before saving.
-- The check below rejects anything that is not a cell centre, so exact pins cannot be stored.

alter table public.reports add column if not exists cell_lat numeric(8,5);
alter table public.reports add column if not exists cell_lng numeric(8,5);

alter table public.reports drop constraint if exists reports_cell_check;
alter table public.reports add constraint reports_cell_check check (
  (cell_lat is null and cell_lng is null) or (
    cell_lat between 16.5 and 17.3 and cell_lng between 95.8 and 96.6
    and mod(cell_lat * 10000, 15) = 7.5
    and mod(cell_lng * 10000, 15) = 7.5
  )
);

-- Same view as before, with the cell centre added at the end.
create or replace view public.reports_public as
select
  r.id,
  r.zone_id,
  r.category,
  r.time_of_day,
  r.created_at,
  exists (
    select 1 from public.reports o
    where o.id <> r.id
      and o.zone_id = r.zone_id
      and o.category = r.category
      and o.device_id <> r.device_id
      and abs(extract(epoch from (o.created_at - r.created_at))) <= 7 * 86400
  ) as verified,
  r.cell_lat,
  r.cell_lng
from public.reports r
where r.created_at > now() - interval '90 days';

grant select on public.reports_public to anon, authenticated;

-- Short anonymous comments on an area, with a report button. Run once in the Supabase SQL editor,
-- after 20261217_reports.sql. Raw rows (with the random device id) are never readable by the app.

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  zone_id text not null check (char_length(zone_id) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 3 and 280),
  device_id text not null check (char_length(device_id) between 8 and 64),
  created_at timestamptz not null default now()
);

create table if not exists public.comment_flags (
  comment_id uuid not null references public.comments(id) on delete cascade,
  device_id text not null check (char_length(device_id) between 8 and 64),
  created_at timestamptz not null default now(),
  primary key (comment_id, device_id)
);

alter table public.comments enable row level security;
alter table public.comment_flags enable row level security;

drop policy if exists "anyone can add a comment" on public.comments;
create policy "anyone can add a comment" on public.comments
  for insert to anon, authenticated
  with check (created_at between now() - interval '1 minute' and now() + interval '1 minute');

drop policy if exists "anyone can flag a comment" on public.comment_flags;
create policy "anyone can flag a comment" on public.comment_flags
  for insert to anon, authenticated
  with check (true);

-- Public view: no device id, last 90 days, and hidden once 2 different devices report it.
create or replace view public.comments_public as
select c.id, c.zone_id, c.body, c.created_at
from public.comments c
where c.created_at > now() - interval '90 days'
  and (select count(*) from public.comment_flags f where f.comment_id = c.id) < 2;

grant select on public.comments_public to anon, authenticated;
grant insert on public.comments, public.comment_flags to anon, authenticated;

-- Community discussion posts. These use fictional labels or anonymous user labels.
create table if not exists public.community_messages (
  id uuid primary key default gen_random_uuid(),
  zone_id text not null check (char_length(zone_id) between 1 and 120),
  body text not null check (char_length(btrim(body)) between 2 and 280),
  author_label text not null check (char_length(author_label) between 1 and 60),
  avatar text not null check (char_length(avatar) between 1 and 8),
  parent_id uuid references public.community_messages(id) on delete cascade,
  simulated boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.community_messages enable row level security;
drop policy if exists "community messages are public" on public.community_messages;
create policy "community messages are public" on public.community_messages
  for select to anon, authenticated using (true);
drop policy if exists "signed in users can post community messages" on public.community_messages;
create policy "signed in users can post community messages" on public.community_messages
  for insert to authenticated
  with check (
    (select auth.uid()) is not null
    and (select auth.jwt() ->> 'is_anonymous') = 'false'
    and simulated = false
    and created_at between now() - interval '1 minute' and now() + interval '1 minute'
  );
grant select on public.community_messages to anon, authenticated;
grant insert on public.community_messages to authenticated;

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
