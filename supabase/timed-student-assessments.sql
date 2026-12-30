-- Timed student assessment enforcement. Apply after admin-exams-management.sql.
alter table public.practice_tests add column if not exists starts_at timestamptz;
alter table public.practice_tests add column if not exists duration_minutes integer not null default 20 check (duration_minutes between 1 and 300);
alter table public.practice_tests add column if not exists scheduled boolean not null default false;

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
  if v_test.scheduled and (v_test.starts_at is null or now() < v_test.starts_at) then
    raise exception 'This scheduled examination has not started yet.';
  end if;
  if v_test.scheduled and now() > v_test.starts_at + make_interval(mins => v_test.duration_minutes) then
    raise exception 'The examination time window has ended.';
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
    raise exception 'Pass the previous level with at least 70 percent to unlock this assessment.';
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
    'duration_minutes', v_test.duration_minutes,
    'scheduled', v_test.scheduled,
    'starts_at', v_test.starts_at,
    'questions', v_questions
  );
end;
$$;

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
  if v_test.scheduled and (v_test.starts_at is null or now() < v_test.starts_at) then
    raise exception 'This scheduled examination has not started yet.';
  end if;
  if v_test.scheduled and now() > v_test.starts_at + make_interval(mins => v_test.duration_minutes) then
    raise exception 'The examination time window has ended.';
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
    if a is null then
      raise exception 'One or more answers are missing.';
    end if;
    if a->>'selected_option' is null or a->>'selected_option' = 'null' then
      continue;
    end if;
    if (a->>'selected_option') !~ '^[0-9]+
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
$$; then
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
