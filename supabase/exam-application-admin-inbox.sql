-- Allow registered CrackMode admins to review all exam application assistance requests.
-- Students retain their existing policy to read only their own requests.
drop policy if exists "CrackMode admins can read exam application requests" on public.exam_application_requests;
create policy "CrackMode admins can read exam application requests"
  on public.exam_application_requests
  for select to authenticated
  using (
    exists (
      select 1
      from public.admin_users
      where admin_users.user_id = (select auth.uid())
    )
  );
