-- Sprig Phase 2 -- advisor fixes found on the first real apply.
--
-- 1. auth_rls_initplan (0003): the anonymous-session guard called `auth.jwt()` inside a larger subselect, which the linter
--    reads as a per-row call. Rewriting it as `((select auth.jwt()) ->> 'is_anonymous')` is the documented form and is
--    semantically identical (null-safe: a missing claim passes).
-- 2. anon/authenticated could execute the platform helper public.rls_auto_enable() (a Supabase event-trigger function) as
--    an RPC. Event triggers do not need the caller to hold EXECUTE, so revoke it (guarded: absent on some projects).

alter policy profiles_update_own on public.profiles
  using (id = (select auth.uid()) and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true))
  with check (id = (select auth.uid()) and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true));

alter policy comments_insert_own on public.comments
  with check (
    user_id = (select auth.uid())
    and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true)
    and exists (select 1 from public.posts p where p.id = comments.post_id and p.status = 'published')
  );

alter policy post_likes_insert_own on public.post_likes
  with check (
    user_id = (select auth.uid())
    and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true)
    and exists (select 1 from public.posts p where p.id = post_likes.post_id and p.status = 'published')
  );

alter policy comment_likes_insert_own on public.comment_likes
  with check (
    user_id = (select auth.uid())
    and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true)
    and exists (
      select 1
      from public.comments c
      join public.posts p on p.id = c.post_id
      where c.id = comment_likes.comment_id and p.status = 'published'
    )
  );

alter policy bookmarks_insert_own on public.bookmarks
  with check (
    user_id = (select auth.uid())
    and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true)
    and exists (select 1 from public.posts p where p.id = bookmarks.post_id and p.status = 'published')
  );

alter policy reading_progress_insert_own on public.reading_progress
  with check (
    user_id = (select auth.uid())
    and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true)
    and exists (
      select 1 from public.posts p
      where p.id = reading_progress.post_id and p.status = 'published' and p.kind = 'article'
    )
  );

alter policy reading_progress_update_own on public.reading_progress
  using (user_id = (select auth.uid()) and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true))
  with check (user_id = (select auth.uid()) and (((select auth.jwt()) ->> 'is_anonymous')::boolean is not true));

do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke all on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;
