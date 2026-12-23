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


-- Assessment questions are never directly readable by students. The RPC below
-- returns only prompts/options, while scoring stays inside PostgreSQL.
create table if not exists public.test_questions (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.practice_tests(id) on delete cascade,
  prompt text not null,
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) >= 2),
  correct_option integer not null check (correct_option >= 0 and correct_option < jsonb_array_length(options)),
  points numeric(8,2) not null default 1 check (points > 0),
  position integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.test_questions enable row level security;

alter table public.test_attempts
  add column if not exists total_marks numeric(8,2),
  add column if not exists score_percentage numeric(5,2),
  add column if not exists passed boolean not null default false;

create index if not exists test_questions_test_position_idx
  on public.test_questions(test_id, position);

-- A student can retrieve a published test only after the previous level is passed.
create or replace function public.get_level_test(p_test_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_student uuid := auth.uid();
  v_test public.practice_tests%rowtype;
  v_previous text;
  v_questions jsonb;
begin
  if v_student is null then
    raise exception 'Please sign in to access this assessment.';
  end if;

  select * into v_test
  from public.practice_tests
  where id = p_test_id and is_published = true;

  if not found then
    raise exception 'Assessment not found or not published.';
  end if;

  v_previous := case v_test.level
    when 'intermediate' then 'beginner'
    when 'advanced' then 'intermediate'
    when 'expert' then 'advanced'
    else null
  end;

  if v_previous is not null and not exists (
    select 1 from public.student_level_progress
    where student_id = v_student and level = v_previous and passed = true
  ) then
    raise exception 'Pass the previous level with at least 70% to unlock this assessment.';
  end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', q.id,
      'prompt', q.prompt,
      'options', q.options,
      'points', q.points,
      'position', q.position
    ) order by q.position, q.id
  ), '[]'::jsonb)
  into v_questions
  from public.test_questions q
  where q.test_id = p_test_id;

  if jsonb_array_length(v_questions) = 0 then
    raise exception 'This assessment does not have questions yet.';
  end if;

  return jsonb_build_object(
    'id', v_test.id,
    'title', v_test.title,
    'level', v_test.level,
    'pass_percentage', v_test.pass_percentage,
    'total_marks', v_test.total_marks,
    'questions', v_questions
  );
end;
$$;

-- Answers are scored server-side. The client never receives correct_option.
create or replace function public.submit_level_test(p_test_id uuid, p_answers jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_student uuid := auth.uid();
  v_test public.practice_tests%rowtype;
  v_previous text;
  v_question_count integer;
  v_answer_count integer;
  v_score numeric(8,2) := 0;
  v_total numeric(8,2) := 0;
  v_percentage numeric(5,2);
  v_passed boolean;
  v_next text;
  q record;
  a jsonb;
begin
  if v_student is null then
    raise exception 'Please sign in before submitting an assessment.';
  end if;
  if jsonb_typeof(p_answers) <> 'array' then
    raise exception 'Answers must be submitted as an array.';
  end if;

  select * into v_test
  from public.practice_tests
  where id = p_test_id and is_published = true;
  if not found then
    raise exception 'Assessment not found or not published.';
  end if;

  v_previous := case v_test.level
    when 'intermediate' then 'beginner'
    when 'advanced' then 'intermediate'
    when 'expert' then 'advanced'
    else null
  end;
  if v_previous is not null and not exists (
    select 1 from public.student_level_progress
    where student_id = v_student and level = v_previous and passed = true
  ) then
    raise exception 'The previous level has not been passed.';
  end if;

  select count(*), coalesce(sum(points), 0)
  into v_question_count, v_total
  from public.test_questions where test_id = p_test_id;
  v_answer_count := jsonb_array_length(p_answers);
  if v_question_count = 0 or v_answer_count <> v_question_count then
    raise exception 'Please answer every question before submitting.';
  end if;

  for q in
    select id, correct_option, points
    from public.test_questions
    where test_id = p_test_id
  loop
    select ans.value into a
    from jsonb_array_elements(p_answers) as ans(value)
    where ans.value->>'question_id' = q.id::text
    limit 1;
    if a is null or (a->>'selected_option') !~ '^[0-9]+$' then
      raise exception 'One or more answers are invalid.';
    end if;
    if (a->>'selected_option')::integer < 0
       or (a->>'selected_option')::integer >= (
         select jsonb_array_length(options)
         from public.test_questions where id = q.id
       ) then
      raise exception 'One or more selected options are invalid.';
    end if;
    if (a->>'selected_option')::integer = q.correct_option then
      v_score := v_score + q.points;
    end if;
  end loop;

  if v_total <= 0 or v_total <> v_test.total_marks then
    raise exception 'Assessment question marks must add up to the published total marks.';
  end if;

  v_percentage := round((v_score / v_total) * 100, 2);
  v_passed := v_percentage >= v_test.pass_percentage;

  insert into public.test_attempts
    (student_id, test_id, score, total_marks, score_percentage, passed)
  values
    (v_student, p_test_id, v_score, v_total, v_percentage, v_passed);

  insert into public.student_level_progress
    (student_id, level, best_score, total_marks, score_percentage, passed, unlocked, updated_at)
  values
    (v_student, v_test.level, v_score, v_total, v_percentage, v_passed, true, now())
  on conflict (student_id, level) do update set
    best_score = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.best_score else public.student_level_progress.best_score end,
    total_marks = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.total_marks else public.student_level_progress.total_marks end,
    score_percentage = greatest(
      coalesce(public.student_level_progress.score_percentage, 0),
      excluded.score_percentage
    ),
    passed = public.student_level_progress.passed or excluded.passed,
    unlocked = true,
    updated_at = now();

  if v_passed then
    v_next := case v_test.level
      when 'beginner' then 'intermediate'
      when 'intermediate' then 'advanced'
      when 'advanced' then 'expert'
      else null
    end;
    if v_next is not null then
      insert into public.student_level_progress
        (student_id, level, unlocked, updated_at)
      values (v_student, v_next, true, now())
      on conflict (student_id, level) do update set
        unlocked = true,
        updated_at = now();
    end if;
  end if;

  return jsonb_build_object(
    'score', v_score,
    'total_marks', v_total,
    'percentage', v_percentage,
    'passed', v_passed,
    'pass_percentage', v_test.pass_percentage,
    'next_level_unlocked', v_passed and v_test.level <> 'expert'
  );
end;
$$;

revoke all on function public.get_level_test(uuid) from public;
revoke all on function public.submit_level_test(uuid, jsonb) from public;
grant execute on function public.get_level_test(uuid) to authenticated;
grant execute on function public.submit_level_test(uuid, jsonb) to authenticated;

-- No student-facing insert/update/delete policies are provided for courses,
-- lessons, tests, materials, class schedules, or enrolment administration.
-- Manage those records from the trusted Supabase dashboard only.
 then
      raise exception 'One or more answers are invalid.';
    end if;
    if (a->>'selected_option')::integer < 0
       or (a->>'selected_option')::integer >= (
         select jsonb_array_length(options)
         from public.test_questions where id = q.id
       ) then
      raise exception 'One or more selected options are invalid.';
    end if;
    if (a->>'selected_option')::integer = q.correct_option then
      v_score := v_score + q.points;
    end if;
  end loop;

  if v_total <= 0 or v_total <> v_test.total_marks then
    raise exception 'Assessment question marks must add up to the published total marks.';
  end if;

  v_percentage := round((v_score / v_total) * 100, 2);
  v_passed := v_percentage >= v_test.pass_percentage;

  insert into public.test_attempts
    (student_id, test_id, score, total_marks, score_percentage, passed)
  values
    (v_student, p_test_id, v_score, v_total, v_percentage, v_passed);

  insert into public.student_level_progress
    (student_id, level, best_score, total_marks, score_percentage, passed, unlocked, updated_at)
  values
    (v_student, v_test.level, v_score, v_total, v_percentage, v_passed, true, now())
  on conflict (student_id, level) do update set
    best_score = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.best_score else public.student_level_progress.best_score end,
    total_marks = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.total_marks else public.student_level_progress.total_marks end,
    score_percentage = greatest(
      coalesce(public.student_level_progress.score_percentage, 0),
      excluded.score_percentage
    ),
    passed = public.student_level_progress.passed or excluded.passed,
    unlocked = true,
    updated_at = now();

  if v_passed then
    v_next := case v_test.level
      when 'beginner' then 'intermediate'
      when 'intermediate' then 'advanced'
      when 'advanced' then 'expert'
      else null
    end;
    if v_next is not null then
      insert into public.student_level_progress
        (student_id, level, unlocked, updated_at)
      values (v_student, v_next, true, now())
      on conflict (student_id, level) do update set
        unlocked = true,
        updated_at = now();
    end if;
  end if;

  return jsonb_build_object(
    'score', v_score,
    'total_marks', v_total,
    'percentage', v_percentage,
    'passed', v_passed,
    'pass_percentage', v_test.pass_percentage,
    'next_level_unlocked', v_passed and v_test.level <> 'expert'
  );
end;
$$;

revoke all on function public.get_level_test(uuid) from public;
revoke all on function public.submit_level_test(uuid, jsonb) from public;
grant execute on function public.get_level_test(uuid) to authenticated;
grant execute on function public.submit_level_test(uuid, jsonb) to authenticated;

-- No student-facing insert/update/delete policies are provided for courses,
-- lessons, tests, materials, class schedules, or enrolment administration.
-- Manage those records from the trusted Supabase dashboard only.
 then
      raise exception 'One or more answers are invalid.';
    end if;
    if (a->>'selected_option')::integer < 0
       or (a->>'selected_option')::integer >= (
         select jsonb_array_length(options)
         from public.test_questions where id = q.id
       ) then
      raise exception 'One or more selected options are invalid.';
    end if;
    if (a->>'selected_option')::integer = q.correct_option then
      v_score := v_score + q.points;
    end if;
  end loop;

  if v_total <= 0 or v_total <> v_test.total_marks then
    raise exception 'Assessment question marks must add up to the published total marks.';
  end if;

  v_percentage := round((v_score / v_total) * 100, 2);
  v_passed := v_percentage >= v_test.pass_percentage;

  insert into public.test_attempts
    (student_id, test_id, score, total_marks, score_percentage, passed)
  values
    (v_student, p_test_id, v_score, v_total, v_percentage, v_passed);

  insert into public.student_level_progress
    (student_id, level, best_score, total_marks, score_percentage, passed, unlocked, updated_at)
  values
    (v_student, v_test.level, v_score, v_total, v_percentage, v_passed, true, now())
  on conflict (student_id, level) do update set
    best_score = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.best_score else public.student_level_progress.best_score end,
    total_marks = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.total_marks else public.student_level_progress.total_marks end,
    score_percentage = greatest(
      coalesce(public.student_level_progress.score_percentage, 0),
      excluded.score_percentage
    ),
    passed = public.student_level_progress.passed or excluded.passed,
    unlocked = true,
    updated_at = now();

  if v_passed then
    v_next := case v_test.level
      when 'beginner' then 'intermediate'
      when 'intermediate' then 'advanced'
      when 'advanced' then 'expert'
      else null
    end;
    if v_next is not null then
      insert into public.student_level_progress
        (student_id, level, unlocked, updated_at)
      values (v_student, v_next, true, now())
      on conflict (student_id, level) do update set
        unlocked = true,
        updated_at = now();
    end if;
  end if;

  return jsonb_build_object(
    'score', v_score,
    'total_marks', v_total,
    'percentage', v_percentage,
    'passed', v_passed,
    'pass_percentage', v_test.pass_percentage,
    'next_level_unlocked', v_passed and v_test.level <> 'expert'
  );
end;
$$;

revoke all on function public.get_level_test(uuid) from public;
revoke all on function public.submit_level_test(uuid, jsonb) from public;
grant execute on function public.get_level_test(uuid) to authenticated;
grant execute on function public.submit_level_test(uuid, jsonb) to authenticated;

-- No student-facing insert/update/delete policies are provided for courses,
-- lessons, tests, materials, class schedules, or enrolment administration.
-- Manage those records from the trusted Supabase dashboard only.
 then
      raise exception 'One or more answers are invalid.';
    end if;
    if (a->>'selected_option')::integer < 0
       or (a->>'selected_option')::integer >= (
         select jsonb_array_length(options)
         from public.test_questions where id = q.id
       ) then
      raise exception 'One or more selected options are invalid.';
    end if;
    if (a->>'selected_option')::integer = q.correct_option then
      v_score := v_score + q.points;
    end if;
  end loop;

  if v_total <= 0 or v_total <> v_test.total_marks then
    raise exception 'Assessment question marks must add up to the published total marks.';
  end if;

  v_percentage := round((v_score / v_total) * 100, 2);
  v_passed := v_percentage >= v_test.pass_percentage;

  insert into public.test_attempts
    (student_id, test_id, score, total_marks, score_percentage, passed)
  values
    (v_student, p_test_id, v_score, v_total, v_percentage, v_passed);

  insert into public.student_level_progress
    (student_id, level, best_score, total_marks, score_percentage, passed, unlocked, updated_at)
  values
    (v_student, v_test.level, v_score, v_total, v_percentage, v_passed, true, now())
  on conflict (student_id, level) do update set
    best_score = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.best_score else public.student_level_progress.best_score end,
    total_marks = case
      when public.student_level_progress.score_percentage is null
        or excluded.score_percentage > public.student_level_progress.score_percentage
      then excluded.total_marks else public.student_level_progress.total_marks end,
    score_percentage = greatest(
      coalesce(public.student_level_progress.score_percentage, 0),
      excluded.score_percentage
    ),
    passed = public.student_level_progress.passed or excluded.passed,
    unlocked = true,
    updated_at = now();

  if v_passed then
    v_next := case v_test.level
      when 'beginner' then 'intermediate'
      when 'intermediate' then 'advanced'
      when 'advanced' then 'expert'
      else null
    end;
    if v_next is not null then
      insert into public.student_level_progress
        (student_id, level, unlocked, updated_at)
      values (v_student, v_next, true, now())
      on conflict (student_id, level) do update set
        unlocked = true,
        updated_at = now();
    end if;
  end if;

  return jsonb_build_object(
    'score', v_score,
    'total_marks', v_total,
    'percentage', v_percentage,
    'passed', v_passed,
    'pass_percentage', v_test.pass_percentage,
    'next_level_unlocked', v_passed and v_test.level <> 'expert'
  );
end;
$$;

revoke all on function public.get_level_test(uuid) from public;
revoke all on function public.submit_level_test(uuid, jsonb) from public;
grant execute on function public.get_level_test(uuid) to authenticated;
grant execute on function public.submit_level_test(uuid, jsonb) to authenticated;

-- No student-facing insert/update/delete policies are provided for courses,
-- lessons, tests, materials, class schedules, or enrolment administration.
-- Manage those records from the trusted Supabase dashboard only.
