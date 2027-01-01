-- Run once in the Supabase SQL Editor before the scheduled collector expires jobs.
-- Expired rows are retained for duplicate detection and excluded from public job policies.
alter table public.crackmode_jobs
  drop constraint if exists crackmode_jobs_status_check;
alter table public.crackmode_jobs
  add constraint crackmode_jobs_status_check
  check (status in ('draft','upcoming','published','expired'));

create index if not exists crackmode_jobs_expiry_idx
  on public.crackmode_jobs(last_date)
  where status in ('draft','upcoming','published');
