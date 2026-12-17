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
