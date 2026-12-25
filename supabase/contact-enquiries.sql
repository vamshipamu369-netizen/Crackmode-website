-- Contact enquiries submitted from the public CrackMode contact form.
create table if not exists public.contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references auth.users(id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  contact text not null check (char_length(contact) between 1 and 180),
  topic text not null default 'Other enquiry',
  message text,
  created_at timestamptz not null default now()
);

create index if not exists contact_enquiries_created_idx
  on public.contact_enquiries(created_at desc);

alter table public.contact_enquiries enable row level security;

drop policy if exists "Anyone can submit contact enquiries" on public.contact_enquiries;
create policy "Anyone can submit contact enquiries"
  on public.contact_enquiries for insert to anon, authenticated
  with check (
    student_id is null or student_id = (select auth.uid())
  );

drop policy if exists "CrackMode admins can read contact enquiries" on public.contact_enquiries;
create policy "CrackMode admins can read contact enquiries"
  on public.contact_enquiries for select to authenticated
  using (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );
