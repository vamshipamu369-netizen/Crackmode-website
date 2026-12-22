-- CrackMode learning platform schema
-- Run this file once in Supabase SQL Editor.
-- Content tables are managed by trusted project admins in Supabase.
-- Students can only read published content and their own learning records.

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.course_enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','active','completed','cancelled')),
  enrolled_at timestamptz not null default now(),
  unique (student_id, course_id)
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  description text not null default '',
  content_url text,
  position integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completed boolean not null default false,
  last_viewed_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (student_id, lesson_id)
);

create table if not exists public.practice_tests (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  description text not null default '',
  level text not null default 'beginner' check (level in ('beginner','intermediate','advanced','expert')),
  pass_percentage numeric(5,2) not null default 70 check (pass_percentage between 0 and 100),
  total_marks numeric(8,2) not null check (total_marks > 0),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- Verified progression is written by a trusted assessment backend only.
create table if not exists public.student_level_progress (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  level text not null check (level in ('beginner','intermediate','advanced','expert')),
  best_score numeric(8,2),
  total_marks numeric(8,2),
  score_percentage numeric(5,2),
  passed boolean not null default false,
  unlocked boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (student_id, level),
  check (score_percentage is null or score_percentage between 0 and 100)
);

create table if not exists public.test_attempts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  test_id uuid not null references public.practice_tests(id) on delete cascade,
  score numeric(8,2) not null check (score >= 0),
  attempted_at timestamptz not null default now()
);

create table if not exists public.study_materials (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  file_url text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses(id) on delete set null,
  title text not null,
  starts_at timestamptz not null,
  meeting_url text,
  is_published boolean not null default false
);

create table if not exists public.student_notifications (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists course_enrollments_student_idx on public.course_enrollments(student_id);
create index if not exists lessons_course_position_idx on public.lessons(course_id, position);
create index if not exists lesson_progress_student_idx on public.lesson_progress(student_id, last_viewed_at desc);
create index if not exists test_attempts_student_idx on public.test_attempts(student_id, attempted_at desc);
create index if not exists student_notifications_student_idx on public.student_notifications(student_id, created_at desc);

alter table public.courses enable row level security;
alter table public.course_enrollments enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.practice_tests enable row level security;
alter table public.test_attempts enable row level security;
alter table public.student_level_progress enable row level security;
alter table public.study_materials enable row level security;
alter table public.class_sessions enable row level security;
alter table public.student_notifications enable row level security;

-- Published catalogue content can be read by signed-in students.
drop policy if exists "Signed-in students read published courses" on public.courses;
create policy "Signed-in students read published courses" on public.courses
for select to authenticated using (is_published);

drop policy if exists "Students read their enrollments" on public.course_enrollments;
create policy "Students read their enrollments" on public.course_enrollments
for select to authenticated using (student_id = (select auth.uid()));

drop policy if exists "Students read lessons for active courses" on public.lessons;
create policy "Students read lessons for active courses" on public.lessons
for select to authenticated using (
  is_published and exists (
    select 1 from public.course_enrollments e
    where e.course_id = lessons.course_id
      and e.student_id = (select auth.uid())
      and e.status = 'active'
  )
);

drop policy if exists "Students read own lesson progress" on public.lesson_progress;
create policy "Students read own lesson progress" on public.lesson_progress
for select to authenticated using (student_id = (select auth.uid()));

drop policy if exists "Students create own lesson progress" on public.lesson_progress;
create policy "Students create own lesson progress" on public.lesson_progress
for insert to authenticated with check (student_id = (select auth.uid()));

drop policy if exists "Students update own lesson progress" on public.lesson_progress;
create policy "Students update own lesson progress" on public.lesson_progress
for update to authenticated
using (student_id = (select auth.uid()))
with check (student_id = (select auth.uid()));

drop policy if exists "Signed-in students read published tests" on public.practice_tests;
create policy "Signed-in students read published tests" on public.practice_tests
for select to authenticated using (is_published);

drop policy if exists "Students read own test attempts" on public.test_attempts;
create policy "Students read own test attempts" on public.test_attempts
for select to authenticated using (student_id = (select auth.uid()));

drop policy if exists "Students read own level progress" on public.student_level_progress;
create policy "Students read own level progress" on public.student_level_progress
for select to authenticated using (student_id = (select auth.uid()));

-- Only a trusted backend using the service role may write verified level progress.

-- Test attempts must be written by a trusted server-side scorer.
-- Do not allow clients to submit their own scores.

drop policy if exists "Signed-in students read published materials" on public.study_materials;
create policy "Signed-in students read published materials" on public.study_materials
for select to authenticated using (is_published);

drop policy if exists "Signed-in students read published classes" on public.class_sessions;
create policy "Signed-in students read published classes" on public.class_sessions
for select to authenticated using (is_published);

drop policy if exists "Students read own notifications" on public.student_notifications;
create policy "Students read own notifications" on public.student_notifications
for select to authenticated using (student_id = (select auth.uid()));

drop policy if exists "Students mark own notifications read" on public.student_notifications;
create policy "Students mark own notifications read" on public.student_notifications
for update to authenticated
using (student_id = (select auth.uid()))
with check (student_id = (select auth.uid()));

-- No student-facing insert/update/delete policies are provided for courses,
-- lessons, tests, materials, class schedules, or enrolment administration.
-- Manage those records from the trusted Supabase dashboard only.
