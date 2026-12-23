-- CrackMode dashboard and public job visibility setup.
-- Run once in Supabase SQL Editor. This does not delete existing jobs or students.

-- Keep the existing Jobs table and its records. Public visitors can read
-- rows whose status is published; unpublished rows remain hidden.
alter table public."Jobs" enable row level security;

drop policy if exists "Public can read published CrackMode jobs" on public."Jobs";
create policy "Public can read published CrackMode jobs"
on public."Jobs"
for select
to anon, authenticated
using (lower(coalesce(status::text, '')) in ('published', 'upcoming', 'coming soon', 'coming_soon'));

-- Public avatar bucket so profile photos can render in the student dashboard.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-avatars',
  'student-avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- A signed-in student may upload only inside their own user-ID folder.
drop policy if exists "Students upload their own CrackMode avatar" on storage.objects;
create policy "Students upload their own CrackMode avatar"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'student-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Public read is intentional because the bucket is public.
drop policy if exists "Public can view CrackMode avatars" on storage.objects;
create policy "Public can view CrackMode avatars"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'student-avatars');
