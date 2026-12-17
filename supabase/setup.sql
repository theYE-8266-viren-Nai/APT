-- Sate Cha database setup: reports, approximate locations and comments.
-- Paste the whole file into the Supabase SQL editor and press Run. Safe to run again.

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

-- Anyone can add a report, but cannot backdate it. No select, update or delete policy.
drop policy if exists "anyone can add a report" on public.reports;
create policy "anyone can add a report" on public.reports
  for insert to anon, authenticated
  with check (created_at between now() - interval '1 minute' and now() + interval '1 minute');

grant insert on public.reports to anon, authenticated;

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
