-- CrackMode government jobs + secure admin access
-- Run this entire file in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admin_users enable row level security;
drop policy if exists "Admins can read own admin record" on public.admin_users;
create policy "Admins can read own admin record"
  on public.admin_users for select to authenticated
  using (user_id = auth.uid());

create table if not exists public.crackmode_jobs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organization text not null default '',
  location text not null default '',
  category text not null default '',
  qualification text not null default '',
  age_limit text not null default '',
  vacancies text not null default '',
  salary text not null default '',
  application_start_date date,
  last_date date,
  fee_general text not null default '',
  fee_obc text not null default '',
  fee_sc_st text not null default '',
  fee_ews text not null default '',
  fee_pwd text not null default '',
  description text not null default '',
  application_steps text not null default '',
  notification_url text not null default '',
  application_url text not null default '',
  status text not null default 'draft' check (status in ('draft','upcoming','published','expired')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.crackmode_jobs enable row level security;

-- Remove any old policies on this new table before applying the intended rules.
drop policy if exists "Public read published and upcoming jobs" on public.crackmode_jobs;
drop policy if exists "Admins manage jobs" on public.crackmode_jobs;
create policy "Public read published and upcoming jobs"
  on public.crackmode_jobs for select to anon, authenticated
  using (status in ('published','upcoming'));
create policy "Admins manage jobs"
  on public.crackmode_jobs for all to authenticated
  using (exists (select 1 from public.admin_users a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admin_users a where a.user_id = auth.uid()));

create index if not exists crackmode_jobs_status_deadline_idx
  on public.crackmode_jobs(status, last_date);

-- Assign the supplied admin email to its existing Supabase Auth account.
-- This inserts no account and grants no access if that email has not signed up yet.
insert into public.admin_users(user_id)
select id from auth.users
where lower(email) = lower('vamshipamu369@gmail.com')
on conflict (user_id) do nothing;

-- Verify exactly which account was granted admin access.
select u.email, a.user_id, a.created_at
from public.admin_users a
join auth.users u on u.id = a.user_id
where lower(u.email) = lower('vamshipamu369@gmail.com');
