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

-- Public view: no device id. A report is verified when a different device reported
-- the same category in the same zone within 7 days.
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
  ) as verified
from public.reports r
where r.created_at > now() - interval '90 days';

grant select on public.reports_public to anon, authenticated;
grant insert on public.reports to anon, authenticated;
