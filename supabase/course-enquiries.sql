-- Persist Live Class and Recorded Class enquiries from the homepage.
create table if not exists public.course_enquiries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  contact text not null check (char_length(contact) between 3 and 180),
  course text not null check (char_length(course) between 1 and 120),
  created_at timestamptz not null default now()
);

alter table public.course_enquiries enable row level security;

drop policy if exists "Visitors can submit course enquiries" on public.course_enquiries;
create policy "Visitors can submit course enquiries"
  on public.course_enquiries
  for insert to anon, authenticated
  with check (
    student_id is null or student_id = (select auth.uid())
  );

create index if not exists course_enquiries_created_at_idx
  on public.course_enquiries(created_at desc);
