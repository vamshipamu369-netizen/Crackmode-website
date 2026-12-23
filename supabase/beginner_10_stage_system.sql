-- CrackMode Beginner: 10 stages, 50 questions per stage, perfect score required.
-- Safe to run repeatedly. Existing jobs, students, courses and prior test records are not deleted.
create table if not exists public.beginner_stage_questions(
 id uuid primary key default gen_random_uuid(),
 stage integer not null check(stage between 1 and 10),
 subject text not null check(subject in('English','Reasoning','Arithmetic','Numerical Ability','General Knowledge')),
 position integer not null check(position between 1 and 10),
 prompt text not null,
 options jsonb not null check(jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
 correct_option integer not null check(correct_option between 0 and 3),
 unique(stage,subject,position)
);
create table if not exists public.beginner_stage_progress(
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null unique references auth.users(id) on delete cascade,
 current_stage integer not null default 1 check(current_stage between 1 and 10),
 highest_unlocked integer not null default 1 check(highest_unlocked between 1 and 10),
 passed_stages integer[] not null default '{}',
 completed boolean not null default false,
 updated_at timestamptz not null default now()
);
create table if not exists public.beginner_stage_attempts(
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references auth.users(id) on delete cascade,
 stage integer not null check(stage between 1 and 10),
 score numeric(5,2) not null check(score between 0 and 25),
 total_marks numeric(5,2) not null default 25 check(total_marks=25),
 correct_count integer not null check(correct_count between 0 and 50),
 passed boolean not null default false,
 question_ids uuid[] not null,
 attempted_at timestamptz not null default now()
);
create table if not exists public.beginner_stage_sessions(
 id uuid primary key default gen_random_uuid(),
 student_id uuid not null references auth.users(id) on delete cascade,
 stage integer not null check(stage between 1 and 10),
 question_ids uuid[] not null,
 created_at timestamptz not null default now(),
 submitted_at timestamptz
);
create index if not exists beginner_stage_attempts_student_idx on public.beginner_stage_attempts(student_id,attempted_at desc);
alter table public.beginner_stage_questions enable row level security;
alter table public.beginner_stage_progress enable row level security;
alter table public.beginner_stage_attempts enable row level security;
alter table public.beginner_stage_sessions enable row level security;
-- Keep answer keys and session records inaccessible to browser clients.
revoke all on public.beginner_stage_questions from anon, authenticated;
revoke all on public.beginner_stage_sessions from anon, authenticated;
revoke all on public.beginner_stage_progress from anon, authenticated;
revoke all on public.beginner_stage_attempts from anon, authenticated;
grant select on public.beginner_stage_progress, public.beginner_stage_attempts to authenticated;
drop policy if exists "Students read own beginner stage progress" on public.beginner_stage_progress;
create policy "Students read own beginner stage progress" on public.beginner_stage_progress for select to authenticated using(student_id=(select auth.uid()));
drop policy if exists "Students read own beginner stage attempts" on public.beginner_stage_attempts;
create policy "Students read own beginner stage attempts" on public.beginner_stage_attempts for select to authenticated using(student_id=(select auth.uid()));
-- Question data is in beginner_stage_01.sql through beginner_stage_10.sql.



-- The previous single Beginner quiz must not unlock Intermediate anymore.
-- Intermediate becomes eligible only after all ten new Beginner stages are passed.
update public.student_level_progress
set passed=false, best_score=null, total_marks=null, score_percentage=null, unlocked=true, updated_at=now()
where level='beginner';

-- Clear old level unlock flags so the former one-test Beginner result cannot bypass the new journey.
update public.student_level_progress
set passed=false, best_score=null, total_marks=null, score_percentage=null, unlocked=false, updated_at=now()
where level in ('intermediate','advanced','expert');

create or replace function public.get_beginner_stage(p_stage integer)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_student uuid:=auth.uid(); v_progress public.beginner_stage_progress%rowtype; v_ids uuid[]; v_questions jsonb; v_session uuid;
begin
 if v_student is null then raise exception 'Please sign in to access Beginner assessments.'; end if;
 if p_stage<1 or p_stage>10 then raise exception 'Beginner stage must be between 1 and 10.'; end if;
 insert into public.beginner_stage_progress(student_id) values(v_student) on conflict(student_id) do nothing;
 select * into v_progress from public.beginner_stage_progress where student_id=v_student for update;
 if v_progress.completed then raise exception 'You have completed all 10 Beginner stages.'; end if;
 if p_stage<>v_progress.current_stage then raise exception 'Your current available Beginner stage is %.',v_progress.current_stage; end if;
 select array_agg(id order by subject,position) into v_ids from public.beginner_stage_questions where stage=p_stage;
 if coalesce(array_length(v_ids,1),0)<>50 then raise exception 'This Beginner stage must contain exactly 50 questions.'; end if;
 insert into public.beginner_stage_sessions(student_id,stage,question_ids) values(v_student,p_stage,v_ids) returning id into v_session;
 select jsonb_agg(jsonb_build_object('id',q.id,'subject',q.subject,'position',q.position,'prompt',q.prompt,'options',q.options) order by q.subject,q.position)
 into v_questions from public.beginner_stage_questions q where q.id=any(v_ids);
 return jsonb_build_object('session_id',v_session,'stage',p_stage,'title','Beginner Stage '||p_stage,'total_marks',25,'pass_marks',25,'question_count',50,'questions',v_questions);
end; $$;

create or replace function public.submit_beginner_stage(p_session_id uuid,p_answers jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_student uuid:=auth.uid(); v_session public.beginner_stage_sessions%rowtype; v_progress public.beginner_stage_progress%rowtype;
 v_answer_count integer; v_correct integer:=0; v_score numeric(5,2); v_passed boolean; q record; a jsonb;
begin
 if v_student is null then raise exception 'Please sign in before submitting this assessment.'; end if;
 if jsonb_typeof(p_answers)<>'array' then raise exception 'Answers must be submitted as an array.'; end if;
 select * into v_session from public.beginner_stage_sessions where id=p_session_id and student_id=v_student for update;
 if not found then raise exception 'Assessment session not found. Open the stage again.'; end if;
 if v_session.submitted_at is not null then raise exception 'This assessment has already been submitted.'; end if;
 select * into v_progress from public.beginner_stage_progress where student_id=v_student for update;
 if not found or v_progress.completed or v_progress.current_stage<>v_session.stage then raise exception 'Your Beginner progress changed. Return to the levels page and open your current stage.'; end if;
 if jsonb_array_length(p_answers)<>50 then raise exception 'Please answer all 50 questions.'; end if;
 select count(distinct value->>'question_id') into v_answer_count from jsonb_array_elements(p_answers)
 where (value->>'question_id') in(select unnest(v_session.question_ids)::text);
 if v_answer_count<>50 then raise exception 'Submit each of the 50 questions exactly once.'; end if;
 for q in select id,correct_option,options from public.beginner_stage_questions where id=any(v_session.question_ids) loop
  select value into a from jsonb_array_elements(p_answers) where value->>'question_id'=q.id::text limit 1;
  if a is null or coalesce(a->>'selected_option','') !~ '^[0-3]$' then raise exception 'One or more selected answers are invalid.'; end if;
  if (a->>'selected_option')::integer>=jsonb_array_length(q.options) then raise exception 'One or more selected answers are invalid.'; end if;
  if (a->>'selected_option')::integer=q.correct_option then v_correct:=v_correct+1; end if;
 end loop;
 v_score:=round(v_correct*0.5,2); v_passed:=v_score=25;
 insert into public.beginner_stage_attempts(student_id,stage,score,total_marks,correct_count,passed,question_ids)
 values(v_student,v_session.stage,v_score,25,v_correct,v_passed,v_session.question_ids);
 update public.beginner_stage_sessions set submitted_at=now() where id=p_session_id;
 if v_passed then
  update public.beginner_stage_progress set current_stage=case when v_session.stage<10 then v_session.stage+1 else 10 end,
   highest_unlocked=greatest(highest_unlocked,least(v_session.stage+1,10)),
   passed_stages=case when v_session.stage=any(passed_stages) then passed_stages else array_append(passed_stages,v_session.stage) end,
   completed=(v_session.stage=10),updated_at=now() where student_id=v_student;
  if v_session.stage=10 then
   insert into public.student_level_progress(student_id,level,best_score,total_marks,score_percentage,passed,unlocked,updated_at)
   values(v_student,'beginner',25,25,100,true,true,now())
   on conflict(student_id,level) do update set best_score=25,total_marks=25,score_percentage=100,passed=true,unlocked=true,updated_at=now();
   insert into public.student_level_progress(student_id,level,unlocked,updated_at)
   values(v_student,'intermediate',true,now())
   on conflict(student_id,level) do update set unlocked=true,updated_at=now();
  end if;
 else
  update public.beginner_stage_progress set current_stage=1,highest_unlocked=1,passed_stages='{}',completed=false,updated_at=now() where student_id=v_student;
  update public.student_level_progress set passed=false,best_score=null,total_marks=null,score_percentage=null,unlocked=true,updated_at=now()
  where student_id=v_student and level='beginner';
 end if;
 return jsonb_build_object('stage',v_session.stage,'score',v_score,'total_marks',25,'correct_count',v_correct,'question_count',50,
  'passed',v_passed,'next_stage',case when v_passed and v_session.stage<10 then v_session.stage+1 else null end,
  'reset_to_stage_one',not v_passed,'completed',v_passed and v_session.stage=10);
end; $$;
revoke all on function public.get_beginner_stage(integer) from public;
revoke all on function public.submit_beginner_stage(uuid,jsonb) from public;
grant execute on function public.get_beginner_stage(integer) to authenticated;
grant execute on function public.submit_beginner_stage(uuid,jsonb) to authenticated;
