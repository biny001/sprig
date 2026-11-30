-- Sprig Phase 2 / W1 -- schema (tables, constraints, indexes).
--
-- Order of the W1 migrations:
--   000100_schema    tables, check constraints, indexes            (this file)
--   000200_rls       grants, RLS policies, role guard, is_author()
--   000300_triggers  profile bootstrap, counts, notifications, views RPC
--   000400_storage   buckets + storage.objects policies
--
-- Conventions: uuid pks (gen_random_uuid), timestamptz, snake_case, every object schema-qualified.
-- Counts (like_count, comment_count) and views are plain integer columns that ONLY triggers / the
-- increment_post_views() RPC write; clients have no UPDATE privilege on them (see the rls migration).

-- Holds helper + trigger functions. Not in PostgREST's exposed schemas, so nothing in here is reachable as an RPC.
create schema if not exists private;

-- ---------------------------------------------------------------------------------------------------------------
-- profiles: 1:1 with auth.users, created by a trigger (see triggers migration). Holds NO private data (no email).
-- ---------------------------------------------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  handle      text not null,
  name        text not null default '',
  avatar_path text,                                  -- object path inside the `avatars` bucket: '<uid>/<file>'
  bio         text not null default '',
  role        text not null default 'reader',
  joined_at   timestamptz not null default now(),
  constraint profiles_handle_key       unique (handle),
  constraint profiles_handle_format    check (handle ~ '^[a-z0-9_]{3,30}$'),
  constraint profiles_name_len         check (char_length(name) <= 80),
  constraint profiles_bio_len          check (char_length(bio) <= 500),
  constraint profiles_role_check       check (role in ('reader', 'author')),
  -- the avatar must live in the owner's own folder (no pointing at someone else's file or an external URL)
  constraint profiles_avatar_path_check check (
    avatar_path is null
    or (avatar_path like (id::text || '/%') and char_length(avatar_path) <= 255 and avatar_path not like '%..%')
  )
);

-- Exactly one author: a second row with role = 'author' violates this index (SQLSTATE 23505).
create unique index profiles_single_author on public.profiles (role) where role = 'author';

-- ---------------------------------------------------------------------------------------------------------------
-- topics
-- ---------------------------------------------------------------------------------------------------------------
create table public.topics (
  slug        text primary key,
  label       text not null,
  description text not null default '',
  sort        integer not null default 0,
  created_at  timestamptz not null default now(),
  constraint topics_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40),
  constraint topics_label_len   check (char_length(btrim(label)) between 1 and 60),
  constraint topics_desc_len    check (char_length(description) <= 300)
);

-- ---------------------------------------------------------------------------------------------------------------
-- posts: articles AND notes. Note body lives in `body` (types.ts Note.text), images in `image_path`.
-- cover_path / image_path are object paths in the `covers` bucket (public bucket, author-only writes).
-- ---------------------------------------------------------------------------------------------------------------
create table public.posts (
  id              uuid primary key default gen_random_uuid(),
  kind            text not null,
  slug            text,
  title           text,
  excerpt         text,
  body            text not null default '',          -- markdown
  cover_path      text,                              -- articles
  image_path      text,                              -- notes
  series          text,
  reading_minutes integer,
  status          text not null default 'draft',
  published_at    timestamptz,                       -- set by trigger when status becomes 'published' and it is null
  views           integer not null default 0,        -- written only by increment_post_views()
  like_count      integer not null default 0,        -- written only by triggers
  comment_count   integer not null default 0,        -- written only by triggers
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint posts_slug_key       unique (slug),     -- notes have slug null; nulls never collide
  constraint posts_kind_check     check (kind in ('article', 'note')),
  constraint posts_status_check   check (status in ('draft', 'published')),
  constraint posts_slug_format    check (slug is null or (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120)),
  constraint posts_published_has_date check (status <> 'published' or published_at is not null),
  constraint posts_body_len       check (char_length(body) <= 100000),
  constraint posts_excerpt_len    check (excerpt is null or char_length(excerpt) <= 400),
  constraint posts_series_len     check (series is null or char_length(series) <= 80),
  constraint posts_reading_minutes check (reading_minutes is null or reading_minutes between 1 and 600),
  constraint posts_counts_nonneg  check (views >= 0 and like_count >= 0 and comment_count >= 0),
  constraint posts_cover_path_check check (
    cover_path is null
    or (cover_path ~ '^[A-Za-z0-9_][A-Za-z0-9_./-]*$' and cover_path not like '%..%' and char_length(cover_path) <= 255)
  ),
  constraint posts_image_path_check check (
    image_path is null
    or (image_path ~ '^[A-Za-z0-9_][A-Za-z0-9_./-]*$' and image_path not like '%..%' and char_length(image_path) <= 255)
  ),
  -- article: needs title + slug (cover optional), no note-only fields
  constraint posts_article_shape check (
    kind <> 'article'
    or (title is not null and char_length(btrim(title)) between 1 and 200 and slug is not null and image_path is null)
  ),
  -- note: body is the whole post (1..280 chars), none of the article-only fields
  constraint posts_note_shape check (
    kind <> 'note'
    or (
      slug is null and title is null and excerpt is null and cover_path is null and series is null
      and reading_minutes is null
      and char_length(btrim(body)) between 1 and 280
    )
  )
);

create index posts_published_idx      on public.posts (published_at desc) where status = 'published';
create index posts_kind_published_idx on public.posts (kind, published_at desc) where status = 'published';
create index posts_popular_idx        on public.posts (views desc) where status = 'published' and kind = 'article';

-- ---------------------------------------------------------------------------------------------------------------
-- post_tags: post -> topic
-- ---------------------------------------------------------------------------------------------------------------
create table public.post_tags (
  post_id    uuid not null references public.posts (id) on delete cascade,
  topic_slug text not null references public.topics (slug) on delete cascade on update cascade,
  primary key (post_id, topic_slug)
);
create index post_tags_topic_idx on public.post_tags (topic_slug, post_id);

-- ---------------------------------------------------------------------------------------------------------------
-- comments (flat; reader replies are out of scope). user_id defaults to the caller so clients can omit it.
-- ---------------------------------------------------------------------------------------------------------------
create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null,
  like_count integer not null default 0,             -- written only by triggers
  created_at timestamptz not null default now(),
  constraint comments_body_len check (char_length(btrim(body)) between 1 and 2000),
  constraint comments_like_count_nonneg check (like_count >= 0)
);
create index comments_post_idx on public.comments (post_id, created_at);
create index comments_user_idx on public.comments (user_id);

-- ---------------------------------------------------------------------------------------------------------------
-- likes / bookmarks / reading progress: one row per (user, target)
-- ---------------------------------------------------------------------------------------------------------------
create table public.post_likes (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index post_likes_post_idx on public.post_likes (post_id);

create table public.comment_likes (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  comment_id uuid not null references public.comments (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);
create index comment_likes_comment_idx on public.comment_likes (comment_id);

create table public.bookmarks (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index bookmarks_post_idx on public.bookmarks (post_id);
create index bookmarks_user_recent_idx on public.bookmarks (user_id, created_at desc);

-- pct only ever increases: enforced by a BEFORE UPDATE trigger (triggers migration), so a plain upsert is safe.
create table public.reading_progress (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  pct        integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, post_id),
  constraint reading_progress_pct_range check (pct between 0 and 100)
);
create index reading_progress_post_idx on public.reading_progress (post_id);

-- ---------------------------------------------------------------------------------------------------------------
-- subscribers (newsletter). Email is lower-cased by a BEFORE INSERT trigger; unique on the normalised value.
-- Rows are written ONLY by public.subscribe() (security definer, triggers migration): clients have no INSERT privilege,
-- so a duplicate signup never errors and the list cannot be probed.
-- ---------------------------------------------------------------------------------------------------------------
create table public.subscribers (
  id           uuid primary key default gen_random_uuid(),
  email        text not null,
  user_id      uuid references public.profiles (id) on delete set null,
  confirmed_at timestamptz,                          -- reserved for double opt-in; nothing sets it yet
  created_at   timestamptz not null default now(),
  constraint subscribers_email_key    unique (email),
  constraint subscribers_email_format check (
    email = lower(btrim(email))
    and char_length(email) <= 254
    and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'
  )
);
create index subscribers_user_idx on public.subscribers (user_id);

-- ---------------------------------------------------------------------------------------------------------------
-- notifications: written ONLY by triggers (security definer). Recipient = user_id.
-- ---------------------------------------------------------------------------------------------------------------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,   -- recipient
  kind       text not null,
  actor_id   uuid not null references public.profiles (id) on delete cascade,
  post_id    uuid not null references public.posts (id) on delete cascade,
  comment_id uuid references public.comments (id) on delete cascade,
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_kind_check check (kind in ('like', 'comment')),
  constraint notifications_no_self    check (user_id <> actor_id)
);
create index notifications_user_recent_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx      on public.notifications (user_id) where read_at is null;
create index notifications_actor_idx       on public.notifications (actor_id);
create index notifications_post_idx        on public.notifications (post_id);
create index notifications_comment_idx     on public.notifications (comment_id);
-- a like notifies once per (recipient, actor, post). The row is KEPT when the like is removed, so like/unlike toggling
-- can never raise the unread badge again.
create unique index notifications_like_once on public.notifications (user_id, actor_id, post_id) where kind = 'like';
