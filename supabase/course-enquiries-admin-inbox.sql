-- Allow only registered CrackMode admins to read submitted class enquiries.
alter table public.course_enquiries enable row level security;

drop policy if exists "CrackMode admins can read course enquiries" on public.course_enquiries;
create policy "CrackMode admins can read course enquiries"
  on public.course_enquiries
  for select to authenticated
  using (
    exists (
      select 1
      from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );
