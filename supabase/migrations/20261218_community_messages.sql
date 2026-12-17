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
create policy "community messages are public" on public.community_messages for select to anon, authenticated using (true);
drop policy if exists "signed in users can post community messages" on public.community_messages;
create policy "signed in users can post community messages" on public.community_messages for insert to authenticated
  with check ((select auth.uid()) is not null and (select auth.jwt() ->> 'is_anonymous') = 'false' and simulated = false and created_at between now() - interval '1 minute' and now() + interval '1 minute');
grant select on public.community_messages to anon, authenticated;
grant insert on public.community_messages to authenticated;
