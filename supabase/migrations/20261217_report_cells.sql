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
