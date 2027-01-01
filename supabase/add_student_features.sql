
-- CrackMode add-on: study time, subject tagging and leaderboard-ready records.
-- Run after the existing supabase/schema.sql in Supabase SQL Editor.
alter table public.practice_tests add column if not exists subject text not null default 'General';
create table if not exists public.student_study_sessions (
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references auth.users(id) on delete cascade,
 subject text not null check (char_length(subject) between 1 and 80),
 study_date date not null default current_date,
 duration_minutes integer not null check (duration_minutes between 1 and 960),
 created_at timestamptz not null default now()
);
create index if not exists student_study_sessions_student_date_idx
 on public.student_study_sessions(student_id,study_date desc);
alter table public.student_study_sessions enable row level security;
drop policy if exists "Students read own study sessions" on public.student_study_sessions;
create policy "Students read own study sessions" on public.student_study_sessions
 for select to authenticated using (student_id=(select auth.uid()));
drop policy if exists "Students add own study sessions" on public.student_study_sessions;
create policy "Students add own study sessions" on public.student_study_sessions
 for insert to authenticated with check (student_id=(select auth.uid()));
