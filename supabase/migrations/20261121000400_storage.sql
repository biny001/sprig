-- Sprig Phase 2 / W1 -- storage buckets + storage.objects policies.
--
-- covers  : public read, author-only write. Article covers AND note images (posts.cover_path / posts.image_path).
--           Object path convention (not enforced here): '<yyyy>/<uuid>.<ext>'.
-- avatars : public read, a user may write only inside the folder named after their own uid ('<uid>/<file>').
--           profiles.avatar_path is constrained to start with '<uid>/' (schema migration).
--           Anonymous sign-in sessions (JWT claim is_anonymous = true) cannot upload or overwrite avatars.
--
-- Public buckets serve /storage/v1/object/public/<bucket>/<path> WITHOUT consulting RLS, so no broad SELECT policy is
-- needed (and none is created: nobody can LIST a bucket). The narrow SELECT policy below exists because supabase-js
-- `upload(..., { upsert: true })` and `update`/`move` read the existing row first.
-- The bucket limits (size + mime types) are enforced by the Storage API; RLS enforces who may write where.
-- SVG is deliberately not allowed (script-capable). Direct DELETE on storage tables is blocked by Supabase itself, so
-- removing files goes through the Storage API (`remove()`), which still obeys the delete policy below.
--
-- One policy per action covers both buckets (OR of the two rules), so there are no overlapping permissive policies.
-- Rule A (covers):  bucket_id = 'covers'  and the caller is the author (private.is_author(), rls migration).
-- Rule B (avatars): bucket_id = 'avatars' and the path is exactly '<caller uid>/<file>' (one folder level).
--                   storage.foldername('a/b.png') = {a}; storage.foldername('b.png') = {} so a root file never matches.
--                   Write policies (insert / update) additionally require a non-anonymous session:
--                   ((select auth.jwt() ->> 'is_anonymous')::boolean is not true), null-safe.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('covers',  'covers',  true, 5 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('avatars', 'avatars', true, 2 * 1024 * 1024, array['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
on conflict (id) do update
  set name = excluded.name,
      public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists sprig_objects_select on storage.objects;
create policy sprig_objects_select on storage.objects
  for select to authenticated
  using (
    (bucket_id = 'covers' and (select private.is_author()))
    or (
      bucket_id = 'avatars'
      and (storage.foldername(name))[1] = (select auth.uid())::text
      and array_length(storage.foldername(name), 1) = 1
    )
  );

drop policy if exists sprig_objects_insert on storage.objects;
create policy sprig_objects_insert on storage.objects
  for insert to authenticated
  with check (
    (bucket_id = 'covers' and (select private.is_author()))
    or (
      bucket_id = 'avatars'
      and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
      and (storage.foldername(name))[1] = (select auth.uid())::text
      and array_length(storage.foldername(name), 1) = 1
    )
  );

drop policy if exists sprig_objects_update on storage.objects;
create policy sprig_objects_update on storage.objects
  for update to authenticated
  using (
    (bucket_id = 'covers' and (select private.is_author()))
    or (
      bucket_id = 'avatars'
      and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
      and (storage.foldername(name))[1] = (select auth.uid())::text
      and array_length(storage.foldername(name), 1) = 1
    )
  )
  with check (
    (bucket_id = 'covers' and (select private.is_author()))
    or (
      bucket_id = 'avatars'
      and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
      and (storage.foldername(name))[1] = (select auth.uid())::text
      and array_length(storage.foldername(name), 1) = 1
    )
  );

drop policy if exists sprig_objects_delete on storage.objects;
create policy sprig_objects_delete on storage.objects
  for delete to authenticated
  using (
    (bucket_id = 'covers' and (select private.is_author()))
    or (
      bucket_id = 'avatars'
      and (storage.foldername(name))[1] = (select auth.uid())::text
      and array_length(storage.foldername(name), 1) = 1
    )
  );
