-- Sprig Phase 2 / W1 -- privileges + Row Level Security.
--
-- README (owner only): there is exactly ONE author. Nobody can set `role` through the API (no column privilege,
-- plus a guard trigger below, plus a partial unique index). The blog owner promotes the friend's profile once,
-- from the Supabase SQL editor (runs as `postgres`), after the friend has signed up:
--
--   -- update public.profiles set role = 'author' where id = '<friend-auth-user-uuid>';
--
-- To hand the blog to someone else: set the old author back to 'reader' first, then promote the new one.
--
-- Model: default deny. Every table has RLS ON. We layer three defences, each enough on its own for the case it covers:
--   1. table/column privileges: `anon` / `authenticated` get only the columns and verbs the app needs
--      (counts, views, role, kind, ids are never client-writable);
--   2. RLS policies: who may touch which rows (auth.uid() = user_id, author-only, published-only);
--   3. triggers (separate migration): counts, notifications and the role guard are written by trusted code.
--
-- Anonymous sign-ins (supabase.auth.signInAnonymously) get the `authenticated` role with `is_anonymous: true` in the
-- JWT. Keep that feature OFF in the dashboard; as a second layer every reader WRITE policy below (comments, likes,
-- bookmarks, reading progress, profile update) and the avatar storage policies also require the claim not to be true:
--   ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)      -- null-safe: a missing claim passes
--
-- Supabase gives anon/authenticated ALL on new public tables by default; we REVOKE that first, then grant back.
-- Policies use `(select auth.uid())` so Postgres evaluates it once per statement (initplan) instead of per row.
-- One policy per (table, role set, action): no overlapping permissive policies (advisor 0006).

-- ---------------------------------------------------------------------------------------------------------------
-- Helper: is the caller the author?  SECURITY DEFINER so it can read profiles regardless of profiles' own RLS.
-- Lives in `private` (not exposed by the Data API), so it is not callable as /rpc/is_author.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.is_author()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'author'
  );
$$;

revoke all on function private.is_author() from public, anon, authenticated;
grant execute on function private.is_author() to anon, authenticated;   -- policies run as the caller and call it
grant usage on schema private to anon, authenticated;                   -- needed to resolve private.is_author()

-- ---------------------------------------------------------------------------------------------------------------
-- RLS ON everywhere (default deny: a table with RLS on and no matching policy returns/accepts nothing).
-- ---------------------------------------------------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.topics           enable row level security;
alter table public.posts            enable row level security;
alter table public.post_tags        enable row level security;
alter table public.comments         enable row level security;
alter table public.post_likes       enable row level security;
alter table public.comment_likes    enable row level security;
alter table public.bookmarks        enable row level security;
alter table public.reading_progress enable row level security;
alter table public.subscribers      enable row level security;
alter table public.notifications    enable row level security;

-- ---------------------------------------------------------------------------------------------------------------
-- Privileges. Start from zero, grant back the minimum.
-- ---------------------------------------------------------------------------------------------------------------
revoke all on table
  public.profiles, public.topics, public.posts, public.post_tags, public.comments, public.post_likes,
  public.comment_likes, public.bookmarks, public.reading_progress, public.subscribers, public.notifications
from anon, authenticated;

-- Public reads (rows are still filtered by the policies below).
grant select on public.profiles, public.topics, public.posts, public.post_tags, public.comments to anon, authenticated;

-- Signed-in only reads (rows filtered to the caller's own).
grant select on public.post_likes, public.comment_likes, public.bookmarks, public.reading_progress,
                public.notifications to authenticated;
-- Author-only data: authenticated has the privilege, the policy limits it to the author.
grant select, delete on public.subscribers to authenticated;

-- profiles: NO insert/delete (rows come from the auth trigger and cascade). Update is limited to these columns:
-- role, id and joined_at are not here, so `update profiles set role = 'author'` fails with 42501.
grant update (handle, name, avatar_path, bio) on public.profiles to authenticated;

-- topics: author-only writes (policy), column list is the whole row.
grant insert, update, delete on public.topics to authenticated;

-- posts: author-only writes (policy). `kind`, `views`, `like_count`, `comment_count`, `id`, timestamps are NOT
-- writable by clients: counts come from triggers, `kind` is fixed at creation.
grant insert (kind, slug, title, excerpt, body, cover_path, image_path, series, reading_minutes, status, published_at)
  on public.posts to authenticated;
grant update (slug, title, excerpt, body, cover_path, image_path, series, reading_minutes, status, published_at)
  on public.posts to authenticated;
grant delete on public.posts to authenticated;

grant insert, delete on public.post_tags to authenticated;

-- comments: no UPDATE privilege at all, comments are immutable (delete and repost).
grant insert (post_id, body, user_id) on public.comments to authenticated;
grant delete on public.comments to authenticated;

grant insert (post_id, user_id) on public.post_likes to authenticated;
grant delete on public.post_likes to authenticated;
grant insert (comment_id, user_id) on public.comment_likes to authenticated;
grant delete on public.comment_likes to authenticated;
grant insert (post_id, user_id) on public.bookmarks to authenticated;
grant delete on public.bookmarks to authenticated;

-- reading_progress: supabase-js upsert() emits `ON CONFLICT ... DO UPDATE SET post_id = excluded.post_id, user_id = ...`
-- so all three columns need UPDATE; the trigger pins user_id/post_id and makes pct monotonic. No DELETE.
grant insert (post_id, user_id, pct) on public.reading_progress to authenticated;
grant update (post_id, user_id, pct) on public.reading_progress to authenticated;

-- subscribers: NO insert privilege for anyone. Signups go through public.subscribe(email) (security definer), which
-- validates, normalises and does `on conflict do nothing`, so duplicates are silent and nothing can be probed.

-- notifications: no INSERT (triggers only). Recipient may mark read (read_at only) and dismiss.
grant update (read_at) on public.notifications to authenticated;
grant delete on public.notifications to authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- profiles
-- Safe-option decision: NO `public_profiles` view. A security_invoker=false view runs as its owner and bypasses RLS
-- (advisor 0010) and would expose every signed-up reader to anyone. Instead the table itself is filtered by policy,
-- and it holds no private columns anyway (email stays in auth.users, never copied). Visible rows:
--   * your own profile,
--   * the author's profile (role = 'author'),
--   * anyone who has a visible comment (their name/handle/avatar are shown next to it),
--   * every profile, if you are the author (they moderate comments and see who liked / commented).
-- Embedding `comments?select=*,profiles(handle,name,avatar_path)` therefore works for guests.
-- ---------------------------------------------------------------------------------------------------------------
create policy profiles_select on public.profiles
  for select to anon, authenticated
  using (
    id = (select auth.uid())
    or role = 'author'
    or (select private.is_author())
    or exists (select 1 from public.comments c where c.user_id = profiles.id)
  );

-- Own row only. The column privilege above already excludes role/id/joined_at; the guard trigger below catches
-- anything that slips past a future grant change.
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()) and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true))
  with check (id = (select auth.uid()) and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true));

create or replace function private.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- API roles can never change who is author, or re-key a profile. The SQL editor (postgres) and service_role can.
  if current_user in ('anon', 'authenticated')
     and (new.role is distinct from old.role
          or new.id is distinct from old.id
          or new.joined_at is distinct from old.joined_at) then
    raise exception 'profiles.role, id and joined_at cannot be changed from the API'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_profile_update() from public, anon, authenticated;

drop trigger if exists profiles_guard_update on public.profiles;
create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function private.guard_profile_update();

-- ---------------------------------------------------------------------------------------------------------------
-- topics: public read, author-only write
-- ---------------------------------------------------------------------------------------------------------------
create policy topics_select on public.topics
  for select to anon, authenticated using (true);
create policy topics_insert_author on public.topics
  for insert to authenticated with check ((select private.is_author()));
create policy topics_update_author on public.topics
  for update to authenticated using ((select private.is_author())) with check ((select private.is_author()));
create policy topics_delete_author on public.topics
  for delete to authenticated using ((select private.is_author()));

-- ---------------------------------------------------------------------------------------------------------------
-- posts: everyone reads published; the author reads drafts too; only the author writes.
-- ---------------------------------------------------------------------------------------------------------------
create policy posts_select on public.posts
  for select to anon, authenticated
  using (status = 'published' or (select private.is_author()));
create policy posts_insert_author on public.posts
  for insert to authenticated with check ((select private.is_author()));
create policy posts_update_author on public.posts
  for update to authenticated using ((select private.is_author())) with check ((select private.is_author()));
create policy posts_delete_author on public.posts
  for delete to authenticated using ((select private.is_author()));

-- ---------------------------------------------------------------------------------------------------------------
-- post_tags: visible with their post (so draft tags stay hidden); author-only write
-- ---------------------------------------------------------------------------------------------------------------
create policy post_tags_select on public.post_tags
  for select to anon, authenticated
  using (exists (
    select 1 from public.posts p
    where p.id = post_tags.post_id and (p.status = 'published' or (select private.is_author()))
  ));
create policy post_tags_insert_author on public.post_tags
  for insert to authenticated with check ((select private.is_author()));
create policy post_tags_delete_author on public.post_tags
  for delete to authenticated using ((select private.is_author()));

-- ---------------------------------------------------------------------------------------------------------------
-- comments: public read (of visible posts); a registered (non-anonymous) reader inserts as self on a published post;
-- delete own, author deletes any
-- ---------------------------------------------------------------------------------------------------------------
create policy comments_select on public.comments
  for select to anon, authenticated
  using (exists (
    select 1 from public.posts p
    where p.id = comments.post_id and (p.status = 'published' or (select private.is_author()))
  ));
create policy comments_insert_own on public.comments
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
    and exists (select 1 from public.posts p where p.id = comments.post_id and p.status = 'published')
  );
create policy comments_delete_own_or_author on public.comments
  for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_author()));

-- ---------------------------------------------------------------------------------------------------------------
-- likes: you see and change only your own rows (public counts live on posts.like_count / comments.like_count)
-- ---------------------------------------------------------------------------------------------------------------
create policy post_likes_select_own on public.post_likes
  for select to authenticated using (user_id = (select auth.uid()));
create policy post_likes_insert_own on public.post_likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
    and exists (select 1 from public.posts p where p.id = post_likes.post_id and p.status = 'published')
  );
create policy post_likes_delete_own on public.post_likes
  for delete to authenticated using (user_id = (select auth.uid()));

create policy comment_likes_select_own on public.comment_likes
  for select to authenticated using (user_id = (select auth.uid()));
create policy comment_likes_insert_own on public.comment_likes
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
    and exists (
      select 1
      from public.comments c
      join public.posts p on p.id = c.post_id
      where c.id = comment_likes.comment_id and p.status = 'published'
    )
  );
create policy comment_likes_delete_own on public.comment_likes
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------------------------
-- bookmarks: private to the owner
-- ---------------------------------------------------------------------------------------------------------------
create policy bookmarks_select_own on public.bookmarks
  for select to authenticated using (user_id = (select auth.uid()));
create policy bookmarks_insert_own on public.bookmarks
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
    and exists (select 1 from public.posts p where p.id = bookmarks.post_id and p.status = 'published')
  );
create policy bookmarks_delete_own on public.bookmarks
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------------------------
-- reading_progress: private to the owner, articles only, insert + update (never delete: progress only moves forward)
-- ---------------------------------------------------------------------------------------------------------------
create policy reading_progress_select_own on public.reading_progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy reading_progress_insert_own on public.reading_progress
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true)
    and exists (
      select 1 from public.posts p
      where p.id = reading_progress.post_id and p.status = 'published' and p.kind = 'article'
    )
  );
create policy reading_progress_update_own on public.reading_progress
  for update to authenticated
  using (user_id = (select auth.uid()) and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true))
  with check (user_id = (select auth.uid()) and ((select auth.jwt() ->> 'is_anonymous')::boolean is not true));

-- ---------------------------------------------------------------------------------------------------------------
-- subscribers: only the author reads / deletes. There is deliberately NO insert policy and no insert privilege:
-- anyone subscribes through public.subscribe(email) (triggers migration).
-- ---------------------------------------------------------------------------------------------------------------
create policy subscribers_select_author on public.subscribers
  for select to authenticated using ((select private.is_author()));
create policy subscribers_delete_author on public.subscribers
  for delete to authenticated using ((select private.is_author()));

-- ---------------------------------------------------------------------------------------------------------------
-- notifications: recipient only. No insert policy: rows are created by SECURITY DEFINER triggers.
-- ---------------------------------------------------------------------------------------------------------------
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy notifications_delete_own on public.notifications
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------------------------------------------
-- Tripwire: fail the migration if any Sprig table ended up without RLS (scoped to our tables so an unrelated table
-- in a shared project cannot block the migration; the Supabase advisors cover the rest).
-- ---------------------------------------------------------------------------------------------------------------
do $$
declare
  t text;
begin
  select string_agg(c.relname, ', ') into t
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relkind in ('r', 'p')
    and c.relname in ('profiles', 'topics', 'posts', 'post_tags', 'comments', 'post_likes', 'comment_likes',
                      'bookmarks', 'reading_progress', 'subscribers', 'notifications')
    and not c.relrowsecurity;
  if t is not null then
    raise exception 'RLS is not enabled on: %', t;
  end if;
end
$$;
