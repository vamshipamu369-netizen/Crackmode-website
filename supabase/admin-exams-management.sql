-- CrackMode examination administration policies and IST schedule metadata.
-- Apply after supabase/admin-content-management.sql.
create or replace function public.is_crackmode_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select lower(coalesce(auth.jwt() ->> 'email','')) = 'vamshipamu369@gmail.com'; $$;
revoke all on function public.is_crackmode_admin() from public;
grant execute on function public.is_crackmode_admin() to authenticated;

alter table public.practice_tests add column if not exists starts_at timestamptz;
alter table public.practice_tests add column if not exists duration_minutes integer not null default 20 check (duration_minutes between 1 and 300);
alter table public.practice_tests add column if not exists scheduled boolean not null default false;

drop policy if exists "CrackMode admins manage practice tests" on public.practice_tests;
create policy "CrackMode admins manage practice tests" on public.practice_tests
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());
drop policy if exists "CrackMode admins manage test questions" on public.test_questions;
create policy "CrackMode admins manage test questions" on public.test_questions
for all to authenticated using (public.is_crackmode_admin()) with check (public.is_crackmode_admin());

-- Students may only see published tests. Questions remain protected; students
-- retrieve question prompts/options through the get_level_test RPC only.
drop policy if exists "Students read published practice tests" on public.practice_tests;
create policy "Students read published practice tests" on public.practice_tests
for select to authenticated using (is_published = true);

-- Student access to progress/attempts remains scoped by the existing student_id policies.
