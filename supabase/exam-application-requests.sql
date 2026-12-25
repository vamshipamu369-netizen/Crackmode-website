-- Exam application assistance request table and policies.
create table if not exists public.exam_application_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 100),
  phone text not null check (char_length(phone) between 8 and 18),
  email text,
  exam_name text not null check (char_length(exam_name) between 1 and 180),
  category text not null check (category in ('Telangana Government','Central Government','Banking','Railway','Other')),
  help_type text not null check (help_type in ('Eligibility and notification guidance','Document checklist','Online form filling guidance','Application fee / payment guidance','Other')),
  notes text,
  status text not null default 'submitted' check (status in ('submitted','in_review','contacted','closed')),
  created_at timestamptz not null default now()
);
create index if not exists exam_application_requests_student_created_idx
  on public.exam_application_requests(student_id, created_at desc);
alter table public.exam_application_requests enable row level security;
drop policy if exists "Students submit their own exam application requests" on public.exam_application_requests;
create policy "Students submit their own exam application requests"
  on public.exam_application_requests for insert to authenticated
  with check (student_id = (select auth.uid()));
drop policy if exists "Students read their own exam application requests" on public.exam_application_requests;
create policy "Students read their own exam application requests"
  on public.exam_application_requests for select to authenticated
  using (student_id = (select auth.uid()));
