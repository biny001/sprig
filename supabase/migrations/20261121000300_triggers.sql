-- Sprig Phase 2 / W1 -- triggers and the views RPC.
--
-- Every function: `set search_path = ''` + schema-qualified names. Trigger functions live in `private` (not exposed by
-- the Data API) and EXECUTE is revoked from public/anon/authenticated; triggers still fire (Postgres checks EXECUTE
-- only when a trigger is created). The ones that write across RLS boundaries are SECURITY DEFINER, owned by the
-- migration role (postgres, BYPASSRLS), which is how clients get counts and notifications without write access.
-- The only functions in `public` are increment_post_views() and subscribe(), deliberately callable by anon (see the
-- notes on each).

-- ---------------------------------------------------------------------------------------------------------------
-- 1. auth.users insert -> profile.
--    PRIVACY: profiles are public (comments show handle + name), so NOTHING is derived from the email address.
--      handle = 'u_' || first 10 hex chars of md5(user id)   (stable, unique in practice, reveals nothing)
--      name   = display name from signup metadata ('full_name' or 'name'), trimmed, max 80 chars; else 'Reader'
--    role is ALWAYS 'reader' here; user-controlled signup metadata is never used for role.
--    NEVER BLOCKS A SIGNUP: every failure path ends in a warning plus a fallback insert; if even that fails the user
--    simply has no profile yet (private.create_profile can be re-run, see the backfill select below).
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.create_profile(p_id uuid, p_meta jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_handle text;
  v_name   text;
  v_try    integer := 0;
begin
  begin
    v_name := coalesce(
      left(nullif(btrim(p_meta ->> 'full_name'), ''), 80),
      left(nullif(btrim(p_meta ->> 'name'), ''), 80),
      'Reader'
    );

    loop
      -- try 0: 'u_' + 10 hex; a collision (40 bits, practically never) retries with a different 12-hex suffix
      v_handle := case
        when v_try = 0 then 'u_' || substr(md5(p_id::text), 1, 10)
        else 'u_' || substr(md5(p_id::text || ':' || v_try::text), 1, 12)
      end;
      begin
        insert into public.profiles (id, handle, name, role)
        values (p_id, v_handle, v_name, 'reader')
        on conflict (id) do nothing;
        return;
      exception when unique_violation then
        v_try := v_try + 1;
        if v_try > 20 then
          raise;
        end if;
      end;
    end loop;
  exception when others then
    raise warning 'private.create_profile(%) failed: % (SQLSTATE %); trying the fallback handle', p_id, sqlerrm, sqlstate;
    begin
      insert into public.profiles (id, handle, name, role)
      values (p_id, 'u_' || left(replace(p_id::text, '-', ''), 12), 'Reader', 'reader')
      on conflict (id) do nothing;
    exception when others then
      raise warning 'private.create_profile(%) fallback failed too: % (SQLSTATE %); no profile created', p_id, sqlerrm, sqlstate;
    end;
  end;
end;
$$;
revoke all on function private.create_profile(uuid, jsonb) from public, anon, authenticated;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.create_profile(new.id, new.raw_user_meta_data);
  return new;
exception when others then
  raise warning 'handle_new_user(%) failed: % (SQLSTATE %); signup continues without a profile', new.id, sqlerrm, sqlstate;
  return new;
end;
$$;
revoke all on function private.handle_new_user() from public, anon, authenticated;

-- Unique trigger name (this project's auth.users may carry other triggers) and a guarded create: no `drop trigger`
-- on a table we do not own, and re-applying this migration is a no-op.
do $$
begin
  if not exists (
    select 1
    from pg_trigger t
    where t.tgrelid = 'auth.users'::regclass
      and t.tgname = 'sprig_on_auth_user_created'
      and not t.tgisinternal
  ) then
    create trigger sprig_on_auth_user_created
      after insert on auth.users
      for each row execute function private.handle_new_user();
  end if;
end
$$;

-- Backfill: users that already existed in the project before this migration (e.g. a reused Supabase project).
-- They all become readers; the owner promotes the author afterwards (see the README in the rls migration).
select private.create_profile(u.id, u.raw_user_meta_data)
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id);

-- ---------------------------------------------------------------------------------------------------------------
-- 2. posts: stamp published_at on publish; bump updated_at only when content changes (not on count/views updates)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.touch_post()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  if tg_op = 'UPDATE' then
    if (new.slug, new.title, new.excerpt, new.body, new.cover_path, new.image_path, new.series,
        new.reading_minutes, new.status, new.published_at)
       is distinct from
       (old.slug, old.title, old.excerpt, old.body, old.cover_path, old.image_path, old.series,
        old.reading_minutes, old.status, old.published_at) then
      new.updated_at := now();
    else
      new.updated_at := old.updated_at;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.touch_post() from public, anon, authenticated;

drop trigger if exists posts_touch on public.posts;
create trigger posts_touch
  before insert or update on public.posts
  for each row execute function private.touch_post();

-- ---------------------------------------------------------------------------------------------------------------
-- 3. Counts: like_count / comment_count maintained by triggers. Clients cannot write these columns at all.
--    greatest(..., 0) keeps the counter sane even if a demo seed put a number there without matching rows.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.bump_post_like_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set like_count = like_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update public.posts set like_count = greatest(like_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;
revoke all on function private.bump_post_like_count() from public, anon, authenticated;

drop trigger if exists post_likes_count on public.post_likes;
create trigger post_likes_count
  after insert or delete on public.post_likes
  for each row execute function private.bump_post_like_count();

create or replace function private.bump_comment_like_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.comments set like_count = like_count + 1 where id = new.comment_id;
  elsif tg_op = 'DELETE' then
    update public.comments set like_count = greatest(like_count - 1, 0) where id = old.comment_id;
  end if;
  return null;
end;
$$;
revoke all on function private.bump_comment_like_count() from public, anon, authenticated;

drop trigger if exists comment_likes_count on public.comment_likes;
create trigger comment_likes_count
  after insert or delete on public.comment_likes
  for each row execute function private.bump_comment_like_count();

create or replace function private.bump_post_comment_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set comment_count = comment_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update public.posts set comment_count = greatest(comment_count - 1, 0) where id = old.post_id;
  end if;
  return null;
end;
$$;
revoke all on function private.bump_post_comment_count() from public, anon, authenticated;

drop trigger if exists comments_count on public.comments;
create trigger comments_count
  after insert or delete on public.comments
  for each row execute function private.bump_post_comment_count();

-- ---------------------------------------------------------------------------------------------------------------
-- 4. Notifications (to the author). No self-notifications.
--    Like -> exactly one row per (author, actor, post), ever. The row is KEPT when the like is removed and a re-like does
--    not create or re-open anything, so toggling like/unlike cannot spam the unread badge.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.notify_post_comment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  select p.id into v_author from public.profiles p where p.role = 'author' limit 1;
  if v_author is null or v_author = new.user_id then
    return null;
  end if;
  insert into public.notifications (user_id, kind, actor_id, post_id, comment_id)
  values (v_author, 'comment', new.user_id, new.post_id, new.id);
  return null;
end;
$$;
revoke all on function private.notify_post_comment() from public, anon, authenticated;

drop trigger if exists comments_notify on public.comments;
create trigger comments_notify
  after insert on public.comments
  for each row execute function private.notify_post_comment();

create or replace function private.notify_post_like()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_author uuid;
begin
  select p.id into v_author from public.profiles p where p.role = 'author' limit 1;
  if v_author is null or v_author = new.user_id then
    return null;
  end if;
  insert into public.notifications (user_id, kind, actor_id, post_id)
  values (v_author, 'like', new.user_id, new.post_id)
  on conflict do nothing;   -- notifications_like_once: one like notification per (author, actor, post)
  return null;
end;
$$;
revoke all on function private.notify_post_like() from public, anon, authenticated;

drop trigger if exists post_likes_notify on public.post_likes;
create trigger post_likes_notify
  after insert on public.post_likes
  for each row execute function private.notify_post_like();

-- ---------------------------------------------------------------------------------------------------------------
-- 5. reading_progress: pct only increases; keys are immutable. supabase-js upsert() is therefore safe.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.reading_progress_monotonic()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.user_id := old.user_id;
  new.post_id := old.post_id;
  new.pct := greatest(old.pct, new.pct);
  if new.pct > old.pct then
    new.updated_at := now();
  else
    new.updated_at := old.updated_at;
  end if;
  return new;
end;
$$;
revoke all on function private.reading_progress_monotonic() from public, anon, authenticated;

drop trigger if exists reading_progress_monotonic on public.reading_progress;
create trigger reading_progress_monotonic
  before update on public.reading_progress
  for each row execute function private.reading_progress_monotonic();

-- ---------------------------------------------------------------------------------------------------------------
-- 6. subscribers: normalise the email before the format check / unique index run (defence in depth: subscribe() below
--    already normalises, and clients have no INSERT privilege on the table at all)
-- ---------------------------------------------------------------------------------------------------------------
create or replace function private.normalize_subscriber()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.email := lower(btrim(new.email));
  return new;
end;
$$;
revoke all on function private.normalize_subscriber() from public, anon, authenticated;

drop trigger if exists subscribers_normalize on public.subscribers;
create trigger subscribers_normalize
  before insert on public.subscribers
  for each row execute function private.normalize_subscriber();

-- ---------------------------------------------------------------------------------------------------------------
-- 7. Views counter RPC: POST /rest/v1/rpc/increment_post_views {"post_id": "<uuid>"}
--    SECURITY DEFINER because posts.views is not client-writable. Touches published posts only.
--    Advisor note: lints 0028/0029 (security definer function executable by anon/authenticated) WILL list this one;
--    that is intentional. Known limit: no de-duplication, so anyone can inflate a view count. Call it from a server
--    action once per page render; add rate limiting there if it ever matters.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.increment_post_views(post_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.posts
  set views = views + 1
  where id = increment_post_views.post_id
    and status = 'published';
$$;
revoke all on function public.increment_post_views(uuid) from public, anon, authenticated;
grant execute on function public.increment_post_views(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- 8. Newsletter signup RPC: POST /rest/v1/rpc/subscribe {"p_email": "..."}   (supabase.rpc('subscribe', { p_email }))
--    The ONLY way to add a subscriber (clients have no INSERT on subscribers). SECURITY DEFINER, callable by anon.
--    * invalid email -> error 22023 (says nothing about the list)
--    * duplicate email (any casing) -> silently ignored: `on conflict do nothing`, no error, same empty result, so the
--      endpoint cannot be used to find out who is subscribed
--    * links user_id only for a real signed-in profile; anonymous sign-in sessions and guests are stored unlinked
--    Advisor note: lints 0028/0029 list this one too; intentional. No rate limiting here: throttle in the server action.
-- ---------------------------------------------------------------------------------------------------------------
create or replace function public.subscribe(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_uid   uuid := auth.uid();
begin
  if char_length(v_email) > 254
     or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$' then
    raise exception 'invalid email address' using errcode = '22023';
  end if;

  if coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false)
     or not exists (select 1 from public.profiles p where p.id = v_uid) then
    v_uid := null;
  end if;

  insert into public.subscribers (email, user_id)
  values (v_email, v_uid)
  on conflict do nothing;
end;
$$;
revoke all on function public.subscribe(text) from public, anon, authenticated;
grant execute on function public.subscribe(text) to anon, authenticated;
