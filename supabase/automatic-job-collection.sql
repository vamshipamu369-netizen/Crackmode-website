-- Run in Supabase SQL Editor before enabling the collector.
-- All automatically discovered jobs remain drafts until administrator approval.
alter table public.crackmode_jobs
  add column if not exists source_url text,
  add column if not exists source_name text,
  add column if not exists discovered_at timestamptz;
create unique index if not exists crackmode_jobs_source_url_uidx
  on public.crackmode_jobs(source_url);
create index if not exists crackmode_jobs_pending_discovery_idx
  on public.crackmode_jobs(status, discovered_at desc)
  where source_url is not null;
comment on column public.crackmode_jobs.source_url is 'Official source URL used for duplicate detection.';
comment on column public.crackmode_jobs.source_name is 'Official recruitment source name.';
comment on column public.crackmode_jobs.discovered_at is 'Timestamp when the collector first discovered this candidate.';


-- Allow the collector to mark closed listings as expired.
alter table public.crackmode_jobs
  drop constraint if exists crackmode_jobs_status_check;
alter table public.crackmode_jobs
  add constraint crackmode_jobs_status_check
  check (status in ('draft','upcoming','published','expired'));
