
-- CrackMode add-on: personal study tracking, opt-in competition profiles and safe leaderboards.
-- Run after supabase/schema.sql in the Supabase SQL Editor.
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

create table if not exists public.student_competition_profiles (
 student_id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(display_name) between 1 and 40),
 state text not null check (char_length(state) between 2 and 40),
 allow_public boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table public.student_competition_profiles enable row level security;
drop policy if exists "Students manage own competition profile" on public.student_competition_profiles;
create policy "Students manage own competition profile" on public.student_competition_profiles
 for all to authenticated using (student_id=(select auth.uid()))
 with check (student_id=(select auth.uid()));

alter table public.student_competition_profiles add column if not exists avatar_url text;
drop function if exists public.get_crackmode_leaderboard(text);

create function public.get_crackmode_leaderboard(p_period text default 'daily')
returns table(rank bigint,display_name text,state text,average_score numeric,attempts bigint,avatar_url text)
language plpgsql stable security definer set search_path=public,pg_temp
as $$
declare
 v_since timestamptz;
 v_state text;
begin
 if auth.uid() is null then raise exception 'Sign in required.'; end if;
 if p_period not in ('daily','weekly','state') then raise exception 'Invalid leaderboard period.'; end if;
 if p_period='daily' then v_since:=date_trunc('day',now());
 elsif p_period='weekly' then v_since:=now()-interval '7 days';
 else v_since:='epoch'::timestamptz; end if;
 if p_period='state' then
  select p.state into v_state from public.student_competition_profiles p
   where p.student_id=auth.uid() and p.allow_public=true;
  if v_state is null then raise exception 'Save an opted-in state profile to view your state leaderboard.'; end if;
 end if;
 return query
 with scores as (
  select a.student_id,avg(a.score_percentage)::numeric(6,2) avg_score,count(*)::bigint attempt_count
  from public.test_attempts a
  join public.student_competition_profiles p on p.student_id=a.student_id and p.allow_public=true
  where a.attempted_at>=v_since and (p_period<>'state' or p.state=v_state)
  group by a.student_id
 ), ranked as (
  select row_number() over(order by s.avg_score desc,s.attempt_count desc)::bigint pos,
   p.display_name,p.state,s.avg_score,s.attempt_count,p.avatar_url
  from scores s join public.student_competition_profiles p on p.student_id=s.student_id
 )
 select r.pos,r.display_name,r.state,r.avg_score,r.attempt_count,r.avatar_url
 from ranked r order by r.pos limit 50;
end; $$;
revoke all on function public.get_crackmode_leaderboard(text) from public;
grant execute on function public.get_crackmode_leaderboard(text) to authenticated;
