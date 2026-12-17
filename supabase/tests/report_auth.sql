-- Run as the project owner after setup.sql. All test writes roll back.
begin;

do $$
declare
  candidate jsonb := '{"user":{"email":"signup-test@example.com","user_metadata":{}}}';
begin
  if public.check_sate_cha_signup(candidate) #>> '{error,http_code}' is distinct from '403' then
    raise exception 'Missing declaration accepted';
  end if;
  if public.check_sate_cha_signup(jsonb_set(candidate, '{user,user_metadata,sate_cha_eligible}', 'false')) #>> '{error,http_code}' is distinct from '403' then
    raise exception 'False declaration accepted';
  end if;
  if public.check_sate_cha_signup(jsonb_set(candidate, '{user,user_metadata,sate_cha_eligible}', 'true')) is distinct from '{}'::jsonb then
    raise exception 'Registration rejected with declaration';
  end if;
end $$;

set local role anon;
select id from public.reports_public limit 0;
do $$
begin
  insert into public.reports(zone_id, category, time_of_day, device_id)
    values ('demo-b', 'verbal', 'morning', 'guest-rls-test');
  raise exception 'Guest insert permitted';
exception when insufficient_privilege then null;
end $$;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","is_anonymous":true}';
do $$
begin
  insert into public.reports(zone_id, category, time_of_day, device_id)
    values ('demo-b', 'verbal', 'morning', 'anonymous-rls-test');
  raise exception 'Anonymous Auth user insert permitted';
exception when insufficient_privilege then null;
end $$;

set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000001","is_anonymous":false}';
insert into public.reports(zone_id, category, time_of_day, device_id)
  values ('demo-b', 'verbal', 'morning', 'member-rls-test');
do $$
begin
  insert into public.reports(zone_id, category, time_of_day, device_id, created_at)
    values ('demo-b', 'verbal', 'morning', 'member-rls-test', now() - interval '1 day');
  raise exception 'Backdated report accepted';
exception when insufficient_privilege then null;
end $$;

rollback;
