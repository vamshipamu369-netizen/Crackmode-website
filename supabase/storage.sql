-- CrackMode profile photo storage bucket.
-- Run once in Supabase SQL Editor. Safe to re-run.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-avatars',
  'student-avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Students upload their own profile photos" on storage.objects;
create policy "Students upload their own profile photos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'student-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Students update their own profile photos" on storage.objects;
create policy "Students update their own profile photos"
on storage.objects for update to authenticated
using (
  bucket_id = 'student-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'student-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Students delete their own profile photos" on storage.objects;
create policy "Students delete their own profile photos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'student-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Public can view profile photos" on storage.objects;
create policy "Public can view profile photos"
on storage.objects for select to public
using (bucket_id = 'student-avatars');
