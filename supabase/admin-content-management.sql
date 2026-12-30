-- CrackMode admin content management.
-- Apply this migration in the Supabase SQL Editor before using the admin content studio.
-- The admin identity matches the existing ADMIN_EMAIL check in script.js.
create or replace function public.is_crackmode_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'vamshipamu369@gmail.com';
$$;

revoke all on function public.is_crackmode_admin() from public;
grant execute on function public.is_crackmode_admin() to authenticated;

-- Additional metadata used by the admin lesson editor.
alter table public.lessons add column if not exists video_provider text not null default 'youtube'
  check (video_provider in ('youtube','stream'));
alter table public.lessons add column if not exists subject text not null default '';
alter table public.lessons add column if not exists level text not null default 'beginner'
  check (level in ('beginner','intermediate','advanced'));
alter table public.lessons add column if not exists teacher_name text not null default '';
alter table public.lessons add column if not exists thumbnail_url text;

-- Admin-only write access. Students retain the existing published-content read policies.
drop policy if exists "CrackMode admins manage courses" on public.courses;
create policy "CrackMode admins manage courses" on public.courses
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());

drop policy if exists "CrackMode admins manage lessons" on public.lessons;
create policy "CrackMode admins manage lessons" on public.lessons
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());

drop policy if exists "CrackMode admins manage study materials" on public.study_materials;
create policy "CrackMode admins manage study materials" on public.study_materials
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());

drop policy if exists "CrackMode admins manage class sessions" on public.class_sessions;
create policy "CrackMode admins manage class sessions" on public.class_sessions
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());

drop policy if exists "CrackMode admins manage practice tests" on public.practice_tests;
create policy "CrackMode admins manage practice tests" on public.practice_tests
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());

drop policy if exists "CrackMode admins manage test questions" on public.test_questions;
create policy "CrackMode admins manage test questions" on public.test_questions
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());
