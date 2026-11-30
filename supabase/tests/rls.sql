-- Sprig RLS / privilege / trigger test (Phase 2 / W1). Plain SQL, no pgTAP, no extensions.
--
-- Run against a LOCAL or DEV database that has all four migrations applied (never production: it inserts rows into
-- auth.users, which fire real triggers). Everything happens in one transaction that ends in ROLLBACK, so nothing is kept.
--
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
--   (or paste the whole file into the Supabase SQL editor)
--
-- Every check prints `NOTICE: ok - ...`. The first failed check raises `FAIL: ...` and aborts the script (which
-- rolls back). Last line on success: `NOTICE: ALL RLS TESTS PASSED`, plus a final result row
-- `ALL RLS TESTS PASSED: <n> assertions` for clients that do not show NOTICEs.
--
-- How roles are simulated (the same way PostgREST does it): set request.jwt.claims (auth.uid() reads `sub` from it,
-- auth.jwt() returns it) and `set local role anon | authenticated`. Fixture users (fictional, @example.test):
--   AUTHOR 1111...  promoted to author inside the transaction     R1 2222... reader     R2 3333... reader
--   R4     4444...  reader with no activity                       RM 5555... signs up with {"role":"author"} metadata
--   ANONU  8888...  an anonymous sign-in (email null; JWT carries is_anonymous = true in its own section)
--   COLL 7777..., hostile-email users 6666...0001-0004 and 25 duplicates 9999... exist only for the bootstrap tests.
--   Sign-up / rate-limit fixtures: cccc... email-provider user created before the author exists, eeee... email-provider user
--   that must be refused after, ffff... google-provider user, bbbb... comment flooder, dddd... user with 20 old comments.
-- Posts: A1 published article, A2 draft article, A3 published note. C1 = comment on A1, C2 = comment on draft A2.
--
-- Scoping: every count / handle / email assertion is limited to the fixture ids above (or the fixture posts), so the
-- script does not depend on, or get confused by, whatever else is in the database.
--
-- Reading the results: tests run as `anon` mostly prove the PRIVILEGE layer (anon has no grant, so the statement dies
-- before any policy is looked at). The POLICY layer is proven by the tests run as `authenticated` where the grant
-- exists and only RLS can say no: those pass the expected message '%row-level security%' to fails(), and the
-- "presence" assertions prove the rows a reader cannot see really exist.

begin;
set local client_min_messages = notice;

-- ===========================================================================================================
-- Test helpers (live in a throwaway schema, dropped by the rollback)
-- ===========================================================================================================
create schema rls_test;
grant usage on schema rls_test to anon, authenticated;

-- assertion counter (transaction-local GUC, so it is rolled back with everything else). Reported on the last line so a
-- client that swallows NOTICEs (e.g. an MCP / HTTP SQL runner) still sees a result row.
create function rls_test.tick() returns void
language sql as $$
  select set_config('rls_test.n', (coalesce(nullif(current_setting('rls_test.n', true), ''), '0')::int + 1)::text, true);
$$;

-- expect a single-value query to return exactly p_expected (as text)
create function rls_test.eq(p_label text, p_query text, p_expected text) returns void
language plpgsql as $$
declare
  v text;
begin
  execute p_query into v;
  if v is distinct from p_expected then
    raise exception 'FAIL: % (expected %, got %)', p_label, coalesce(p_expected, 'NULL'), coalesce(v, 'NULL');
  end if;
  perform rls_test.tick();
  raise notice 'ok - %', p_label;
end $$;

-- expect the statement to raise exactly SQLSTATE p_state (and, optionally, a message matching p_msg)
create function rls_test.fails(p_label text, p_stmt text, p_state text, p_msg text default null) returns void
language plpgsql as $$
declare
  v_state text;
  v_msg   text;
begin
  begin
    execute p_stmt;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_msg = message_text;
    if v_state <> p_state then
      raise exception 'FAIL: % (expected SQLSTATE %, got %: %)', p_label, p_state, v_state, v_msg;
    end if;
    if p_msg is not null and v_msg not like p_msg then
      raise exception 'FAIL: % (expected message like %, got: %)', p_label, p_msg, v_msg;
    end if;
    perform rls_test.tick();
    raise notice 'ok - % [%]', p_label, v_msg;
    return;
  end;
  raise exception 'FAIL: % (statement succeeded but must be blocked)', p_label;
end $$;

-- expect the statement to succeed
create function rls_test.works(p_label text, p_stmt text) returns void
language plpgsql as $$
begin
  begin
    execute p_stmt;
  exception when others then
    raise exception 'FAIL: % (unexpected error %: %)', p_label, sqlstate, sqlerrm;
  end;
  perform rls_test.tick();
  raise notice 'ok - %', p_label;
end $$;

-- expect an INSERT/UPDATE/DELETE to touch exactly p_rows rows (RLS filters silently, so 0 means "blocked")
create function rls_test.affects(p_label text, p_stmt text, p_rows bigint) returns void
language plpgsql as $$
declare
  n bigint;
begin
  execute p_stmt;
  get diagnostics n = row_count;
  if n <> p_rows then
    raise exception 'FAIL: % (expected % rows affected, got %)', p_label, p_rows, n;
  end if;
  perform rls_test.tick();
  raise notice 'ok - %', p_label;
end $$;

-- expect a SELECT to be unusable: either "permission denied" or zero visible rows
create function rls_test.blocked(p_label text, p_query text) returns void
language plpgsql as $$
declare
  n bigint;
begin
  begin
    execute 'select count(*) from (' || p_query || ') q' into n;
  exception when insufficient_privilege then
    perform rls_test.tick();
    raise notice 'ok - % [permission denied]', p_label;
    return;
  end;
  if n <> 0 then
    raise exception 'FAIL: % (saw % rows)', p_label, n;
  end if;
  perform rls_test.tick();
  raise notice 'ok - % [0 rows visible]', p_label;
end $$;

grant execute on all functions in schema rls_test to anon, authenticated;

-- ===========================================================================================================
-- 0. Fixtures + trusted-code checks (role: postgres)
-- ===========================================================================================================
-- If a real author already exists, demote them inside this rolled-back transaction so the fixture author can be promoted.
update public.profiles set role = 'reader' where role = 'author';

insert into auth.users (id, aud, role, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'authenticated', 'authenticated', 'sprig-rls-author@example.test', '{"full_name":"Fixture Author"}'),
  ('22222222-2222-4222-8222-222222222222', 'authenticated', 'authenticated', 'sprig-rls-r1@example.test', '{}'),
  ('33333333-3333-4333-8333-333333333333', 'authenticated', 'authenticated', 'sprig-rls-r2@example.test', '{}'),
  ('44444444-4444-4444-8444-444444444444', 'authenticated', 'authenticated', 'sprig-rls-r4@example.test', '{}'),
  ('55555555-5555-4555-8555-555555555555', 'authenticated', 'authenticated', 'sprig-rls-rm@example.test', '{"role":"author","full_name":"Meta Tries Author"}'),
  ('88888888-8888-4888-8888-888888888888', 'authenticated', 'authenticated', null, '{}');

-- ---- profile bootstrap: privacy (nothing derived from the email) ----
select rls_test.eq('handle is u_ + 10 hex of md5(user id), not the email',
  $$select (handle = 'u_' || substr(md5(id::text), 1, 10))::text from public.profiles where id = '11111111-1111-4111-8111-111111111111'$$, 'true');
select rls_test.eq('name comes from the signup display name',
  $$select name from public.profiles where id = '11111111-1111-4111-8111-111111111111'$$, 'Fixture Author');
select rls_test.eq('name falls back to Reader, never to the email local-part',
  $$select name from public.profiles where id = '22222222-2222-4222-8222-222222222222'$$, 'Reader');
select rls_test.eq('role defaults to reader',
  $$select role from public.profiles where id = '22222222-2222-4222-8222-222222222222'$$, 'reader');
select rls_test.eq('signup metadata cannot grant author',
  $$select role from public.profiles where id = '55555555-5555-4555-8555-555555555555'$$, 'reader');
select rls_test.eq('a user without email still gets a profile',
  $$select count(*) from public.profiles where id = '88888888-8888-4888-8888-888888888888'$$, '1');

-- ---- profile bootstrap: hostile emails (null, symbols, accents, 64 chars) and 25 identical local-parts ----
insert into auth.users (id, aud, role, email, raw_user_meta_data) values
  ('66666666-6666-4666-8666-000000000001', 'authenticated', 'authenticated', null, null),
  ('66666666-6666-4666-8666-000000000002', 'authenticated', 'authenticated', '+++@example.test', '{}'),
  ('66666666-6666-4666-8666-000000000003', 'authenticated', 'authenticated', 'é@example.test', '{}'),
  ('66666666-6666-4666-8666-000000000004', 'authenticated', 'authenticated', repeat('a', 64) || '@example.test', '{}');
insert into auth.users (id, aud, role, email, raw_user_meta_data)
select ('99999999-9999-4999-8999-' || lpad(g::text, 12, '0'))::uuid, 'authenticated', 'authenticated',
       'dup@d' || g::text || '.example.test', '{}'::jsonb
from generate_series(1, 25) g;

select rls_test.eq('hostile emails (null, +++, accent, 64 chars) each get a profile',
  $$select count(*) from public.profiles where id::text like '66666666-6666-4666-8666-%'$$, '4');
select rls_test.eq('25 users with the same email local-part each get a profile and a distinct handle',
  $$select count(*)::text || ',' || count(distinct handle)::text from public.profiles where id::text like '99999999-9999-4999-8999-%'$$, '25,25');
select rls_test.eq('every fixture handle has the u_ + 10 hex shape',
  $$select count(*) from public.profiles
    where (id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222',
                  '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444',
                  '55555555-5555-4555-8555-555555555555', '88888888-8888-4888-8888-888888888888')
           or id::text like '66666666-6666-4666-8666-%' or id::text like '99999999-9999-4999-8999-%')
      and handle !~ '^u_[0-9a-f]{10}$'$$, '0');
select rls_test.eq('no handle or name contains the user''s email local-part',
  $$select count(*) from public.profiles p join auth.users u on u.id = p.id
    where (p.id in ('11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222',
                    '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444',
                    '55555555-5555-4555-8555-555555555555')
           or p.id::text like '66666666-6666-4666-8666-%' or p.id::text like '99999999-9999-4999-8999-%')
      and char_length(split_part(coalesce(u.email, ''), '@', 1)) > 0
      and (position(split_part(u.email, '@', 1) in p.handle) > 0 or position(split_part(u.email, '@', 1) in p.name) > 0)$$, '0');

-- ---- profile bootstrap: handle collision is resolved, the trigger cannot block, trigger name, backfill helper ----
update public.profiles set handle = 'u_' || substr(md5('77777777-7777-4777-8777-777777777777'), 1, 10)
where id = '44444444-4444-4444-8444-444444444444';
insert into auth.users (id, aud, role, email, raw_user_meta_data)
values ('77777777-7777-4777-8777-777777777777', 'authenticated', 'authenticated', 'sprig-rls-coll@example.test', '{}');
select rls_test.eq('a taken handle is resolved with a longer suffix (signup not blocked)',
  $$select (handle ~ '^u_[0-9a-f]{12}$')::text from public.profiles where id = '77777777-7777-4777-8777-777777777777'$$, 'true');

select rls_test.works('create_profile never raises, even for an id that has no auth user',
  $$select private.create_profile('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', '{}'::jsonb)$$);
select rls_test.eq('...and it created nothing for that id',
  $$select count(*) from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$, '0');
select rls_test.eq('the auth.users trigger carries the unique Sprig name',
  $$select count(*) from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'sprig_on_auth_user_created' and not tgisinternal$$, '1');

-- backfill helper (used by the migration for users that predate the trigger): re-create a missing profile
delete from public.profiles where id = '55555555-5555-4555-8555-555555555555';
select private.create_profile('55555555-5555-4555-8555-555555555555', '{}'::jsonb);
select rls_test.eq('create_profile restores a missing profile as a reader named Reader',
  $$select (handle = 'u_' || substr(md5(id::text), 1, 10) and role = 'reader' and name = 'Reader')::text
    from public.profiles where id = '55555555-5555-4555-8555-555555555555'$$, 'true');

-- unique, readable handles for the fixtures used below
update public.profiles set handle = 'rlstest_author' where id = '11111111-1111-4111-8111-111111111111';
update public.profiles set handle = 'rlstest_r1'     where id = '22222222-2222-4222-8222-222222222222';
update public.profiles set handle = 'rlstest_r2'     where id = '33333333-3333-4333-8333-333333333333';
update public.profiles set handle = 'rlstest_r4'     where id = '44444444-4444-4444-8444-444444444444';
update public.profiles set handle = 'rlstest_rm'     where id = '55555555-5555-4555-8555-555555555555';

-- closed email sign-ups (private.block_email_signups): while no author exists (the test demoted any real one above),
-- an email-provider sign-up is allowed. Fixtures so far carry no provider, which always passes.
select rls_test.eq('no author exists yet at this point of the test (precondition for the open-window check)',
  $$select count(*) from public.profiles where role = 'author'$$, '0');
select rls_test.works('email-provider sign-up is allowed while no author exists',
  $$insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data) values
    ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'authenticated', 'authenticated', 'sprig-rls-early-email@example.test', '{}',
     '{"provider":"email","providers":["email"]}')$$);
select rls_test.eq('...and that email user got a profile',
  $$select count(*) from public.profiles where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'$$, '1');

-- exactly one author (owner promotion snippet from the rls migration README)
update public.profiles set role = 'author' where id = '11111111-1111-4111-8111-111111111111';
select rls_test.fails('a second author is impossible (partial unique index)',
  $$update public.profiles set role = 'author' where id = '22222222-2222-4222-8222-222222222222'$$, '23505');

-- closed email sign-ups, once the author exists: email is refused, other providers and provider-less rows pass
select rls_test.eq('the auth.users trigger that closes email sign-ups is installed',
  $$select count(*) from pg_trigger where tgrelid = 'auth.users'::regclass and tgname = 'sprig_block_email_signups' and not tgisinternal$$, '1');
select rls_test.fails('email-provider sign-up is refused once an author exists (P0001)',
  $$insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data) values
    ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'authenticated', 'authenticated', 'sprig-rls-late-email@example.test', '{}',
     '{"provider":"email","providers":["email"]}')$$, 'P0001', '%closed%');
select rls_test.eq('...and neither a user nor a profile was left behind',
  $$select (select count(*) from auth.users where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')::text || ','
         || (select count(*) from public.profiles where id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee')::text$$, '0,0');
select rls_test.works('google-provider sign-up is still allowed once an author exists',
  $$insert into auth.users (id, aud, role, email, raw_user_meta_data, raw_app_meta_data) values
    ('ffffffff-ffff-4fff-8fff-ffffffffffff', 'authenticated', 'authenticated', 'sprig-rls-google@example.test', '{}',
     '{"provider":"google","providers":["google"]}')$$);
select rls_test.eq('...and that google user got a profile',
  $$select count(*) from public.profiles where id = 'ffffffff-ffff-4fff-8fff-ffffffffffff'$$, '1');

-- ---- structure: RLS, grants, function hardening ----
select rls_test.eq('RLS enabled on every Sprig table',
  $$select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity
      and c.relname in ('profiles', 'topics', 'posts', 'post_tags', 'comments', 'post_likes', 'comment_likes',
                        'bookmarks', 'reading_progress', 'subscribers', 'notifications')$$, '0');
select rls_test.eq('all eleven Sprig tables exist',
  $$select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and c.relname in ('profiles', 'topics', 'posts', 'post_tags', 'comments', 'post_likes', 'comment_likes',
                        'bookmarks', 'reading_progress', 'subscribers', 'notifications')$$, '11');
select rls_test.eq('anon has no SELECT on subscribers',   $$select has_table_privilege('anon', 'public.subscribers', 'select')::text$$, 'false');
select rls_test.eq('anon has no SELECT on notifications', $$select has_table_privilege('anon', 'public.notifications', 'select')::text$$, 'false');
select rls_test.eq('anon has no SELECT on post_likes',    $$select has_table_privilege('anon', 'public.post_likes', 'select')::text$$, 'false');
select rls_test.eq('anon has no INSERT on subscribers (signups go through subscribe())',
  $$select has_column_privilege('anon', 'public.subscribers', 'email', 'insert')::text$$, 'false');
select rls_test.eq('authenticated has no INSERT on subscribers',
  $$select has_column_privilege('authenticated', 'public.subscribers', 'email', 'insert')::text$$, 'false');
select rls_test.eq('authenticated cannot INSERT notifications', $$select has_table_privilege('authenticated', 'public.notifications', 'insert')::text$$, 'false');
select rls_test.eq('profiles.role is not client-updatable',  $$select has_column_privilege('authenticated', 'public.profiles', 'role', 'update')::text$$, 'false');
select rls_test.eq('profiles.name is client-updatable',      $$select has_column_privilege('authenticated', 'public.profiles', 'name', 'update')::text$$, 'true');
select rls_test.eq('posts.like_count is not client-updatable',  $$select has_column_privilege('authenticated', 'public.posts', 'like_count', 'update')::text$$, 'false');
select rls_test.eq('posts.views is not client-updatable',        $$select has_column_privilege('authenticated', 'public.posts', 'views', 'update')::text$$, 'false');
select rls_test.eq('posts.kind is not client-updatable',         $$select has_column_privilege('authenticated', 'public.posts', 'kind', 'update')::text$$, 'false');
select rls_test.eq('posts.comment_count is not client-insertable', $$select has_column_privilege('authenticated', 'public.posts', 'comment_count', 'insert')::text$$, 'false');
select rls_test.eq('like and bookmark tables have no UPDATE (upsert() would fail, insert + 23505 is the contract)',
  $$select (has_column_privilege('authenticated', 'public.post_likes', 'post_id', 'update')
         or has_column_privilege('authenticated', 'public.comment_likes', 'comment_id', 'update')
         or has_column_privilege('authenticated', 'public.bookmarks', 'post_id', 'update'))::text$$, 'false');

-- catalog loop: nothing in schema private is EXECUTE-able by anon/authenticated except is_author()
select rls_test.eq('no private.* function except is_author() is executable by anon or authenticated',
  $$select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname <> 'is_author'
      and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))$$, '0');
select rls_test.eq('private.is_author() is executable by anon and authenticated (policies call it)',
  $$select (has_function_privilege('anon', 'private.is_author()', 'execute')
        and has_function_privilege('authenticated', 'private.is_author()', 'execute'))::text$$, 'true');
select rls_test.eq('subscribe() and increment_post_views() are executable by anon and authenticated',
  $$select (has_function_privilege('anon', 'public.subscribe(text)', 'execute')
        and has_function_privilege('authenticated', 'public.subscribe(text)', 'execute')
        and has_function_privilege('anon', 'public.increment_post_views(uuid)', 'execute')
        and has_function_privilege('authenticated', 'public.increment_post_views(uuid)', 'execute'))::text$$, 'true');
select rls_test.eq('every Sprig function pins search_path',
  $$select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' or (n.nspname = 'public' and p.proname in ('increment_post_views', 'subscribe')))
      and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')$$, '0');

-- content fixtures (topics may already exist from the seed)
insert into public.topics (slug, label, sort) values ('craft', 'Craft', 10), ('design', 'Design', 20)
on conflict (slug) do nothing;

insert into public.posts (id, kind, slug, title, body, status, published_at) values
  ('a0000000-0000-4000-8000-0000000000a1', 'article', 'rls-test-published', 'RLS test: published', 'Body', 'published', now()),
  ('a0000000-0000-4000-8000-0000000000a2', 'article', 'rls-test-draft',     'RLS test: draft',     'Body', 'draft', null);
insert into public.posts (id, kind, body, status, published_at) values
  ('a0000000-0000-4000-8000-0000000000a3', 'note', 'RLS test note', 'published', now());
insert into public.post_tags (post_id, topic_slug) values
  ('a0000000-0000-4000-8000-0000000000a1', 'craft'),
  ('a0000000-0000-4000-8000-0000000000a2', 'craft');
insert into public.comments (id, post_id, user_id, body) values
  ('c0000000-0000-4000-8000-0000000000c1', 'a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333', 'Fixture comment'),
  ('c0000000-0000-4000-8000-0000000000c2', 'a0000000-0000-4000-8000-0000000000a2', '33333333-3333-4333-8333-333333333333', 'Fixture comment on a draft');

select rls_test.eq('comment trigger maintains posts.comment_count',
  $$select comment_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.eq('comment on a post notifies the author',
  $$select count(*) from public.notifications
    where comment_id = 'c0000000-0000-4000-8000-0000000000c1' and kind = 'comment'
      and user_id = '11111111-1111-4111-8111-111111111111' and actor_id = '33333333-3333-4333-8333-333333333333'$$, '1');

-- ===========================================================================================================
-- 1. anon (guest). These mostly prove the privilege layer (see the note in the header).
-- ===========================================================================================================
reset role; select set_config('request.jwt.claims', '{"role":"anon"}', true); set local role anon;

select rls_test.eq('anon: is_author() is false', $$select private.is_author()::text$$, 'false');
select rls_test.eq('anon reads the published article and note',
  $$select count(*) from public.posts where id in ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-0000000000a3')$$, '2');
select rls_test.eq('anon cannot read a draft',
  $$select count(*) from public.posts where id = 'a0000000-0000-4000-8000-0000000000a2'$$, '0');
select rls_test.eq('anon reads topics', $$select count(*) from public.topics where slug in ('craft', 'design')$$, '2');
select rls_test.eq('anon reads tags of a published post',
  $$select count(*) from public.post_tags where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.eq('anon cannot read tags of a draft',
  $$select count(*) from public.post_tags where post_id = 'a0000000-0000-4000-8000-0000000000a2'$$, '0');
select rls_test.eq('anon reads comments on a published post',
  $$select count(*) from public.comments where id = 'c0000000-0000-4000-8000-0000000000c1'$$, '1');
select rls_test.eq('anon cannot read comments on a draft',
  $$select count(*) from public.comments where id = 'c0000000-0000-4000-8000-0000000000c2'$$, '0');
select rls_test.eq('anon reads the counters',
  $$select comment_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.eq('anon reads the author profile',
  $$select count(*) from public.profiles where id = '11111111-1111-4111-8111-111111111111'$$, '1');
select rls_test.eq('anon reads the profile of a commenter',
  $$select count(*) from public.profiles where id = '33333333-3333-4333-8333-333333333333'$$, '1');
select rls_test.eq('anon cannot enumerate readers without public activity',
  $$select count(*) from public.profiles where id in ('22222222-2222-4222-8222-222222222222', '44444444-4444-4444-8444-444444444444', '55555555-5555-4555-8555-555555555555', '88888888-8888-4888-8888-888888888888')$$, '0');

select rls_test.blocked('anon cannot read post_likes',     $$select * from public.post_likes$$);
select rls_test.blocked('anon cannot read comment_likes',  $$select * from public.comment_likes$$);
select rls_test.blocked('anon cannot read bookmarks',      $$select * from public.bookmarks$$);
select rls_test.blocked('anon cannot read reading_progress', $$select * from public.reading_progress$$);
select rls_test.blocked('anon cannot read notifications',  $$select * from public.notifications$$);
select rls_test.blocked('anon cannot read subscribers',    $$select * from public.subscribers$$);

select rls_test.fails('anon cannot insert a post',
  $$insert into public.posts (kind, title, slug, body, status, published_at) values ('article', 'x', 'anon-x', '', 'published', now())$$, '42501');
select rls_test.fails('anon cannot update a post',  $$update public.posts set title = 'hacked' where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '42501');
select rls_test.fails('anon cannot delete a post',  $$delete from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '42501');
select rls_test.fails('anon cannot forge a counter', $$update public.posts set like_count = 999 where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '42501');
select rls_test.fails('anon cannot insert a topic', $$insert into public.topics (slug, label) values ('anon-topic', 'x')$$, '42501');
select rls_test.fails('anon cannot comment',
  $$insert into public.comments (post_id, user_id, body) values ('a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333', 'x')$$, '42501');
select rls_test.fails('anon cannot like',
  $$insert into public.post_likes (post_id, user_id) values ('a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333')$$, '42501');
select rls_test.fails('anon cannot bookmark',
  $$insert into public.bookmarks (post_id, user_id) values ('a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333')$$, '42501');
select rls_test.fails('anon cannot write reading progress',
  $$insert into public.reading_progress (post_id, user_id, pct) values ('a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333', 10)$$, '42501');
select rls_test.fails('anon cannot forge a notification',
  $$insert into public.notifications (user_id, kind, actor_id, post_id) values ('11111111-1111-4111-8111-111111111111', 'like', '33333333-3333-4333-8333-333333333333', 'a0000000-0000-4000-8000-0000000000a1')$$, '42501');
select rls_test.fails('anon cannot edit a profile', $$update public.profiles set bio = 'x' where id = '33333333-3333-4333-8333-333333333333'$$, '42501');

-- subscribe: only through the RPC. Duplicates are silent and reveal nothing; bad emails are rejected.
select rls_test.fails('anon cannot insert into subscribers directly',
  $$insert into public.subscribers (email) values ('sprig-rls-direct@example.test')$$, '42501');
select rls_test.works('anon can subscribe through the RPC (email is normalised)', $$select public.subscribe('  Sprig-RLS-Fan@Example.test ')$$);
select rls_test.works('subscribing the same address again (other casing) is silent: no error, nothing revealed',
  $$select public.subscribe('SPRIG-RLS-FAN@example.test')$$);
select rls_test.fails('the RPC rejects an invalid email', $$select public.subscribe('not-an-email')$$, '22023');
select rls_test.fails('the RPC rejects an empty email', $$select public.subscribe('')$$, '22023');
select rls_test.fails('the RPC rejects null cleanly (no crash, no row)', $$select public.subscribe(null)$$, '22023');

-- views RPC: bumps published posts only
select rls_test.works('anon can bump views on a published post', $$select public.increment_post_views('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.works('anon can bump views again',               $$select public.increment_post_views('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.works('bumping a draft is a silent no-op',       $$select public.increment_post_views('a0000000-0000-4000-8000-0000000000a2')$$);
select rls_test.eq('views counted on the published post',
  $$select views::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '2');

-- ===========================================================================================================
-- 2. reader R1 (the policy layer: the grants exist, so only RLS can say no)
-- ===========================================================================================================
-- presence assertions (as postgres): the rows R1 must NOT see below really exist
reset role;
select rls_test.eq('presence: the guest subscription exists (so a reader seeing none below is RLS, not an empty table)',
  $$select count(*) from public.subscribers where email = 'sprig-rls-fan@example.test'$$, '1');
select rls_test.eq('presence: the author has notifications (so a reader seeing none below is RLS)',
  $$select (count(*) > 0)::text from public.notifications
    where user_id = '11111111-1111-4111-8111-111111111111' and post_id in ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-0000000000a2', 'a0000000-0000-4000-8000-0000000000a3')$$, 'true');

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true); set local role authenticated;

select rls_test.eq('reader: is_author() is false', $$select private.is_author()::text$$, 'false');
select rls_test.eq('reader sees own profile', $$select count(*) from public.profiles where id = '22222222-2222-4222-8222-222222222222'$$, '1');
select rls_test.eq('reader cannot read a draft', $$select count(*) from public.posts where id = 'a0000000-0000-4000-8000-0000000000a2'$$, '0');
select rls_test.eq('reader cannot read comments on a draft', $$select count(*) from public.comments where id = 'c0000000-0000-4000-8000-0000000000c2'$$, '0');

-- comments
select rls_test.works('reader comments as self (user_id defaults to auth.uid())',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'Reader comment on the article')$$);
select rls_test.works('reader comments on a note',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a3', 'Reader comment on the note')$$);
reset role;
select rls_test.eq('presence: the article comment notified the author',
  $$select count(*) from public.notifications where kind = 'comment' and actor_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.eq('presence: the note comment notified the author',
  $$select count(*) from public.notifications where kind = 'comment' and actor_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a3'$$, '1');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true); set local role authenticated;
select rls_test.eq('comment_count incremented by the trigger',
  $$select comment_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '2');
select rls_test.fails('reader cannot comment as someone else',
  $$insert into public.comments (post_id, user_id, body) values ('a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333', 'spoof')$$, '42501', '%row-level security%');
select rls_test.fails('reader cannot comment on a draft',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a2', 'x')$$, '42501', '%row-level security%');
select rls_test.fails('blank comment is rejected',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', '   ')$$, '23514');
select rls_test.fails('reader cannot set a comment counter on insert',
  $$insert into public.comments (post_id, body, like_count) values ('a0000000-0000-4000-8000-0000000000a1', 'x', 50)$$, '42501');
select rls_test.fails('reader cannot edit a comment (comments are immutable)',
  $$update public.comments set body = 'edited' where user_id = '22222222-2222-4222-8222-222222222222'$$, '42501');
select rls_test.affects('reader cannot delete someone else''s comment',
  $$delete from public.comments where id = 'c0000000-0000-4000-8000-0000000000c1'$$, 0);

-- likes
select rls_test.works('reader likes a post', $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.eq('like_count incremented by the trigger',
  $$select like_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
reset role;
select rls_test.eq('presence: the like notified the author',
  $$select count(*) from public.notifications where kind = 'like' and actor_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true); set local role authenticated;
select rls_test.fails('double like is a unique violation', $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$, '23505');
select rls_test.fails('reader cannot like as someone else',
  $$insert into public.post_likes (post_id, user_id) values ('a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333')$$, '42501', '%row-level security%');
select rls_test.fails('reader cannot like a draft', $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a2')$$, '42501', '%row-level security%');
select rls_test.fails('reader cannot forge like_count', $$update public.posts set like_count = 999 where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '42501');
select rls_test.fails('upsert on likes fails with 42501 (no UPDATE privilege): insert + treat 23505 as success',
  $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1') on conflict (user_id, post_id) do update set post_id = excluded.post_id$$, '42501');
select rls_test.works('reader likes a comment', $$insert into public.comment_likes (comment_id) values ('c0000000-0000-4000-8000-0000000000c1')$$);
select rls_test.eq('comment like_count incremented by the trigger',
  $$select like_count::text from public.comments where id = 'c0000000-0000-4000-8000-0000000000c1'$$, '1');
select rls_test.fails('reader cannot like a comment on a draft',
  $$insert into public.comment_likes (comment_id) values ('c0000000-0000-4000-8000-0000000000c2')$$, '42501', '%row-level security%');

-- bookmarks
select rls_test.works('reader bookmarks a post', $$insert into public.bookmarks (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.fails('reader cannot bookmark as someone else',
  $$insert into public.bookmarks (post_id, user_id) values ('a0000000-0000-4000-8000-0000000000a1', '33333333-3333-4333-8333-333333333333')$$, '42501', '%row-level security%');
select rls_test.fails('reader cannot bookmark a draft', $$insert into public.bookmarks (post_id) values ('a0000000-0000-4000-8000-0000000000a2')$$, '42501', '%row-level security%');
select rls_test.eq('reader reads own bookmark', $$select count(*) from public.bookmarks where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');

-- reading progress: monotonic, own rows, articles only (the upsert below is the exact shape supabase-js sends)
select rls_test.works('reader records progress', $$insert into public.reading_progress (post_id, pct) values ('a0000000-0000-4000-8000-0000000000a1', 40)$$);
select rls_test.works('upsert with a LOWER pct is accepted but ignored',
  $$insert into public.reading_progress (user_id, post_id, pct)
    values ('22222222-2222-4222-8222-222222222222', 'a0000000-0000-4000-8000-0000000000a1', 20)
    on conflict (user_id, post_id) do update set user_id = excluded.user_id, post_id = excluded.post_id, pct = excluded.pct$$);
select rls_test.eq('pct did not go down',
  $$select pct::text from public.reading_progress where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '40');
select rls_test.works('upsert with a HIGHER pct is applied',
  $$insert into public.reading_progress (user_id, post_id, pct)
    values ('22222222-2222-4222-8222-222222222222', 'a0000000-0000-4000-8000-0000000000a1', 70)
    on conflict (user_id, post_id) do update set user_id = excluded.user_id, post_id = excluded.post_id, pct = excluded.pct$$);
select rls_test.eq('pct went up',
  $$select pct::text from public.reading_progress where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '70');
select rls_test.fails('pct above 100 is rejected',
  $$update public.reading_progress set pct = 101 where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '23514');
select rls_test.fails('reader cannot write progress for someone else',
  $$insert into public.reading_progress (user_id, post_id, pct) values ('33333333-3333-4333-8333-333333333333', 'a0000000-0000-4000-8000-0000000000a1', 10)$$, '42501', '%row-level security%');
select rls_test.fails('no progress rows for notes', $$insert into public.reading_progress (post_id, pct) values ('a0000000-0000-4000-8000-0000000000a3', 10)$$, '42501', '%row-level security%');
select rls_test.fails('no progress rows for drafts', $$insert into public.reading_progress (post_id, pct) values ('a0000000-0000-4000-8000-0000000000a2', 10)$$, '42501', '%row-level security%');
select rls_test.fails('progress cannot be deleted (it only moves forward)',
  $$delete from public.reading_progress where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '42501');

-- a reader can never write content (grants exist for the author, so these are POLICY-layer denials)
select rls_test.fails('reader cannot insert a post',
  $$insert into public.posts (kind, title, slug, body, status, published_at) values ('article', 'x', 'reader-x', '', 'published', now())$$, '42501', '%row-level security%');
select rls_test.affects('reader cannot update a post (RLS filters to 0 rows)',
  $$update public.posts set title = 'hacked' where id = 'a0000000-0000-4000-8000-0000000000a1'$$, 0);
select rls_test.affects('reader cannot delete a post', $$delete from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, 0);
select rls_test.fails('reader cannot write the view counter', $$update public.posts set views = 9999 where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '42501');
select rls_test.fails('reader cannot insert a topic', $$insert into public.topics (slug, label) values ('reader-topic', 'x')$$, '42501', '%row-level security%');
select rls_test.affects('reader cannot update a topic', $$update public.topics set label = 'hacked' where slug = 'craft'$$, 0);
select rls_test.affects('reader cannot delete a topic', $$delete from public.topics where slug = 'craft'$$, 0);
select rls_test.fails('reader cannot tag a post',
  $$insert into public.post_tags (post_id, topic_slug) values ('a0000000-0000-4000-8000-0000000000a3', 'craft')$$, '42501', '%row-level security%');
select rls_test.affects('reader cannot untag a post', $$delete from public.post_tags where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, 0);

-- subscribers + notifications are not the reader's
select rls_test.blocked('reader cannot read subscribers (rows exist, see the presence check above)', $$select * from public.subscribers$$);
select rls_test.affects('reader cannot delete subscribers', $$delete from public.subscribers where true$$, 0);
select rls_test.works('reader can subscribe through the RPC (linked to their account)', $$select public.subscribe('sprig-rls-reader1@example.test')$$);
select rls_test.fails('reader cannot insert into subscribers directly',
  $$insert into public.subscribers (email, user_id) values ('sprig-rls-other@example.test', '33333333-3333-4333-8333-333333333333')$$, '42501');
select rls_test.blocked('reader cannot read the author''s notifications', $$select * from public.notifications$$);
select rls_test.fails('reader cannot forge a notification',
  $$insert into public.notifications (user_id, kind, actor_id, post_id) values ('11111111-1111-4111-8111-111111111111', 'like', '22222222-2222-4222-8222-222222222222', 'a0000000-0000-4000-8000-0000000000a1')$$, '42501');
select rls_test.affects('reader cannot mark the author''s notifications read', $$update public.notifications set read_at = now() where true$$, 0);

-- own profile: editable columns only
select rls_test.affects('reader edits own bio', $$update public.profiles set bio = 'Fixture bio' where id = '22222222-2222-4222-8222-222222222222'$$, 1);
select rls_test.affects('reader cannot edit another profile', $$update public.profiles set bio = 'x' where id = '33333333-3333-4333-8333-333333333333'$$, 0);
select rls_test.fails('reader cannot set role', $$update public.profiles set role = 'author' where id = '22222222-2222-4222-8222-222222222222'$$, '42501');
select rls_test.fails('reader cannot set joined_at', $$update public.profiles set joined_at = now() where id = '22222222-2222-4222-8222-222222222222'$$, '42501');
select rls_test.fails('reader cannot create a profile row', $$insert into public.profiles (id, handle) values (gen_random_uuid(), 'sneaky_profile')$$, '42501');
select rls_test.fails('reader cannot delete the profile row', $$delete from public.profiles where id = '22222222-2222-4222-8222-222222222222'$$, '42501');
select rls_test.fails('malformed handle is rejected', $$update public.profiles set handle = 'Bad Handle!' where id = '22222222-2222-4222-8222-222222222222'$$, '23514');
select rls_test.fails('taken handle is rejected (unique fixture handle)', $$update public.profiles set handle = 'rlstest_author' where id = '22222222-2222-4222-8222-222222222222'$$, '23505');
select rls_test.fails('over-long name is rejected', $$update public.profiles set name = repeat('x', 81) where id = '22222222-2222-4222-8222-222222222222'$$, '23514');
select rls_test.fails('avatar path outside own folder is rejected',
  $$update public.profiles set avatar_path = '33333333-3333-4333-8333-333333333333/a.png' where id = '22222222-2222-4222-8222-222222222222'$$, '23514');
select rls_test.works('avatar path inside own folder is accepted',
  $$update public.profiles set avatar_path = '22222222-2222-4222-8222-222222222222/me.webp' where id = '22222222-2222-4222-8222-222222222222'$$);

-- ===========================================================================================================
-- 3. reader R2 (cross-user isolation, and like/unlike toggling)
-- ===========================================================================================================
reset role; select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true); set local role authenticated;

select rls_test.works('R2 likes the same post', $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.eq('like_count counts both readers',
  $$select like_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '2');
select rls_test.eq('R2 sees only own like rows',
  $$select count(*) from public.post_likes where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.affects('R2 cannot delete R1''s like', $$delete from public.post_likes where user_id = '22222222-2222-4222-8222-222222222222'$$, 0);
select rls_test.eq('R2 cannot see R1''s comment likes', $$select count(*) from public.comment_likes where user_id = '22222222-2222-4222-8222-222222222222'$$, '0');
select rls_test.eq('R2 cannot see R1''s bookmarks', $$select count(*) from public.bookmarks where user_id = '22222222-2222-4222-8222-222222222222'$$, '0');
select rls_test.affects('R2 cannot delete R1''s bookmark', $$delete from public.bookmarks where user_id = '22222222-2222-4222-8222-222222222222'$$, 0);
select rls_test.eq('R2 cannot see R1''s reading progress', $$select count(*) from public.reading_progress where user_id = '22222222-2222-4222-8222-222222222222'$$, '0');
select rls_test.affects('R2 cannot update R1''s reading progress', $$update public.reading_progress set pct = 100 where user_id = '22222222-2222-4222-8222-222222222222'$$, 0);
select rls_test.affects('R2 cannot delete R1''s comment', $$delete from public.comments where user_id = '22222222-2222-4222-8222-222222222222'$$, 0);
-- toggle: like, unlike, like, unlike. The counter follows; the author's notification stays a single row (checked later).
select rls_test.affects('R2 unlikes', $$delete from public.post_likes where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, 1);
select rls_test.works('R2 likes again', $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.affects('R2 unlikes again', $$delete from public.post_likes where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, 1);
select rls_test.eq('like_count back to one (R1 only)',
  $$select like_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');

-- ===========================================================================================================
-- 4. reader R4 (no activity): profile visibility
-- ===========================================================================================================
reset role; select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true); set local role authenticated;

select rls_test.eq('R4 sees own profile', $$select count(*) from public.profiles where id = '44444444-4444-4444-8444-444444444444'$$, '1');
select rls_test.eq('R4 sees the author profile', $$select count(*) from public.profiles where id = '11111111-1111-4111-8111-111111111111'$$, '1');
select rls_test.eq('R4 sees profiles of commenters',
  $$select count(*) from public.profiles where id in ('22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333')$$, '2');
select rls_test.eq('R4 cannot see a reader with no public activity',
  $$select count(*) from public.profiles where id in ('55555555-5555-4555-8555-555555555555', '88888888-8888-4888-8888-888888888888')$$, '0');

-- ===========================================================================================================
-- 5. anonymous sign-in session: role `authenticated` but JWT claim is_anonymous = true. Reads work, every write is denied.
-- ===========================================================================================================
reset role; select set_config('request.jwt.claims', '{"sub":"88888888-8888-4888-8888-888888888888","role":"authenticated","is_anonymous":true}', true); set local role authenticated;

select rls_test.eq('anonymous sign-in can still read published posts',
  $$select count(*) from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.fails('anonymous sign-in cannot comment',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'drive-by')$$, '42501', '%row-level security%');
select rls_test.fails('anonymous sign-in cannot like a post',
  $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$, '42501', '%row-level security%');
select rls_test.fails('anonymous sign-in cannot like a comment',
  $$insert into public.comment_likes (comment_id) values ('c0000000-0000-4000-8000-0000000000c1')$$, '42501', '%row-level security%');
select rls_test.fails('anonymous sign-in cannot bookmark',
  $$insert into public.bookmarks (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$, '42501', '%row-level security%');
select rls_test.fails('anonymous sign-in cannot record reading progress',
  $$insert into public.reading_progress (post_id, pct) values ('a0000000-0000-4000-8000-0000000000a1', 10)$$, '42501', '%row-level security%');
select rls_test.affects('anonymous sign-in cannot edit its own profile',
  $$update public.profiles set bio = 'x' where id = '88888888-8888-4888-8888-888888888888'$$, 0);
select rls_test.works('anonymous sign-in can use the subscribe RPC (stored unlinked)', $$select public.subscribe('sprig-rls-anon@example.test')$$);

-- control: the very same user without the claim passes the same policy, so the claim is what blocks above
reset role; select set_config('request.jwt.claims', '{"sub":"88888888-8888-4888-8888-888888888888","role":"authenticated","is_anonymous":false}', true); set local role authenticated;
select rls_test.affects('control: the same user with is_anonymous = false can edit their profile',
  $$update public.profiles set bio = 'control' where id = '88888888-8888-4888-8888-888888888888'$$, 1);

-- ===========================================================================================================
-- 6. author
-- ===========================================================================================================
reset role; select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true); set local role authenticated;

select rls_test.eq('author: is_author() is true', $$select private.is_author()::text$$, 'true');
select rls_test.eq('author reads drafts', $$select count(*) from public.posts where id = 'a0000000-0000-4000-8000-0000000000a2'$$, '1');
select rls_test.eq('author reads draft tags', $$select count(*) from public.post_tags where post_id = 'a0000000-0000-4000-8000-0000000000a2'$$, '1');
select rls_test.eq('author reads comments on a draft', $$select count(*) from public.comments where id = 'c0000000-0000-4000-8000-0000000000c2'$$, '1');
select rls_test.eq('author reads every profile',
  $$select count(*) from public.profiles where id in ('22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333', '44444444-4444-4444-8444-444444444444', '55555555-5555-4555-8555-555555555555')$$, '4');

-- publishing
select rls_test.works('author publishes an article',
  $$insert into public.posts (kind, title, slug, body, status, cover_path) values ('article', 'Hello', 'rls-test-hello', 'Some **markdown**', 'published', 'covers/hello.jpg')$$);
select rls_test.eq('published_at is stamped by the trigger',
  $$select (published_at is not null)::text from public.posts where slug = 'rls-test-hello'$$, 'true');
select rls_test.works('author posts a note', $$insert into public.posts (kind, body, status) values ('note', 'A short fixture note', 'published')$$);
select rls_test.works('a note of exactly 280 chars is fine', $$insert into public.posts (kind, body, status) values ('note', repeat('x', 280), 'published')$$);
select rls_test.fails('a note over 280 chars is rejected', $$insert into public.posts (kind, body, status) values ('note', repeat('x', 281), 'published')$$, '23514');
select rls_test.fails('a note cannot carry a title', $$insert into public.posts (kind, title, body, status) values ('note', 't', 'x', 'published')$$, '23514');
select rls_test.fails('an article needs a title', $$insert into public.posts (kind, slug, body) values ('article', 'rls-test-no-title', '')$$, '23514');
select rls_test.fails('an article needs a slug', $$insert into public.posts (kind, title, body) values ('article', 'No slug', '')$$, '23514');
select rls_test.fails('duplicate slug is rejected', $$insert into public.posts (kind, title, slug, body) values ('article', 'Dup', 'rls-test-hello', '')$$, '23505');
select rls_test.fails('slug format is enforced', $$insert into public.posts (kind, title, slug, body) values ('article', 'Bad', 'Bad Slug', '')$$, '23514');
select rls_test.fails('cover path traversal is rejected', $$insert into public.posts (kind, title, slug, body, cover_path) values ('article', 'Bad', 'rls-test-bad-cover', '', '../etc/passwd')$$, '23514');
select rls_test.works('cover is optional', $$insert into public.posts (kind, title, slug, body) values ('article', 'Cover optional', 'rls-test-nocover', '')$$);
select rls_test.works('author edits a post', $$update public.posts set title = 'Hello again' where slug = 'rls-test-hello'$$);
select rls_test.fails('author cannot change a post''s kind', $$update public.posts set kind = 'note' where slug = 'rls-test-hello'$$, '42501');
select rls_test.fails('author cannot forge like_count', $$update public.posts set like_count = 999 where slug = 'rls-test-hello'$$, '42501');
select rls_test.fails('author cannot forge views', $$update public.posts set views = 999 where slug = 'rls-test-hello'$$, '42501');
select rls_test.fails('author cannot insert counters', $$insert into public.posts (kind, title, slug, body, like_count) values ('article', 'x', 'rls-test-counts', '', 5)$$, '42501');
select rls_test.eq('presence: the draft article about to be deleted exists', $$select count(*) from public.posts where slug = 'rls-test-nocover'$$, '1');
select rls_test.affects('author deletes a post', $$delete from public.posts where slug = 'rls-test-nocover'$$, 1);
select rls_test.eq('the deleted post is gone', $$select count(*) from public.posts where slug = 'rls-test-nocover'$$, '0');

-- topics + tags
select rls_test.works('author creates a topic', $$insert into public.topics (slug, label) values ('rls-test-topic', 'Test')$$);
select rls_test.affects('author updates a topic', $$update public.topics set label = 'Test 2' where slug = 'rls-test-topic'$$, 1);
select rls_test.works('author tags a post', $$insert into public.post_tags (post_id, topic_slug) values ('a0000000-0000-4000-8000-0000000000a3', 'rls-test-topic')$$);
select rls_test.eq('presence: the tag exists before its topic is deleted',
  $$select count(*) from public.post_tags where topic_slug = 'rls-test-topic'$$, '1');
select rls_test.affects('author deletes a topic (tags cascade)', $$delete from public.topics where slug = 'rls-test-topic'$$, 1);
select rls_test.eq('the tag went with its topic', $$select count(*) from public.post_tags where topic_slug = 'rls-test-topic'$$, '0');

-- self actions never notify; moderation
select rls_test.works('author comments on own post', $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'Thanks all')$$);
select rls_test.works('author likes own post', $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.affects('author deletes a reader''s comment',
  $$delete from public.comments where user_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a3'$$, 1);
select rls_test.affects('author deletes own comment', $$delete from public.comments where user_id = '11111111-1111-4111-8111-111111111111'$$, 1);
select rls_test.affects('author unlikes own post', $$delete from public.post_likes where user_id = '11111111-1111-4111-8111-111111111111'$$, 1);
select rls_test.eq('comment_count follows inserts and deletes',
  $$select comment_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '2');
select rls_test.eq('comment_count of the note is back to zero',
  $$select comment_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a3'$$, '0');
select rls_test.eq('like_count is net one (R1 only)',
  $$select like_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');

-- notifications (written by triggers, read by the author)
select rls_test.eq('author notified of a reader comment',
  $$select count(*) from public.notifications where kind = 'comment' and actor_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.eq('author notified of the fixture comment',
  $$select count(*) from public.notifications where comment_id = 'c0000000-0000-4000-8000-0000000000c1'$$, '1');
select rls_test.eq('author notified of a like',
  $$select count(*) from public.notifications where kind = 'like' and actor_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.eq('like, unlike, like, unlike left exactly ONE notification row (toggling cannot spam the badge)',
  $$select count(*) from public.notifications where kind = 'like' and actor_id = '33333333-3333-4333-8333-333333333333' and post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');
select rls_test.eq('deleting a comment removes its notification (presence was asserted after the insert)',
  $$select count(*) from public.notifications where kind = 'comment' and actor_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a3'$$, '0');
select rls_test.eq('no self-notifications',
  $$select count(*) from public.notifications where actor_id = '11111111-1111-4111-8111-111111111111' and post_id in ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-0000000000a2', 'a0000000-0000-4000-8000-0000000000a3')$$, '0');
select rls_test.affects('author marks a notification read',
  $$update public.notifications set read_at = now() where kind = 'like' and actor_id = '22222222-2222-4222-8222-222222222222'$$, 1);
select rls_test.fails('author cannot rewrite a notification', $$update public.notifications set kind = 'comment' where kind = 'like'$$, '42501');
select rls_test.fails('author cannot reassign a notification', $$update public.notifications set user_id = '22222222-2222-4222-8222-222222222222' where true$$, '42501');

-- subscribers (written only by subscribe(); the author reads them)
select rls_test.eq('author reads the three subscriptions made through the RPC',
  $$select count(*) from public.subscribers where email in ('sprig-rls-fan@example.test', 'sprig-rls-reader1@example.test', 'sprig-rls-anon@example.test')$$, '3');
select rls_test.eq('the repeated signup left exactly one row',
  $$select count(*) from public.subscribers where email = 'sprig-rls-fan@example.test'$$, '1');
select rls_test.eq('a signed-in subscriber is linked to the account',
  $$select user_id::text from public.subscribers where email = 'sprig-rls-reader1@example.test'$$, '22222222-2222-4222-8222-222222222222');
select rls_test.eq('a guest subscriber is stored unlinked',
  $$select (user_id is null)::text from public.subscribers where email = 'sprig-rls-fan@example.test'$$, 'true');
select rls_test.eq('an anonymous-session subscriber is stored unlinked',
  $$select (user_id is null)::text from public.subscribers where email = 'sprig-rls-anon@example.test'$$, 'true');
select rls_test.eq('confirmed_at is reserved and empty',
  $$select (confirmed_at is null)::text from public.subscribers where email = 'sprig-rls-fan@example.test'$$, 'true');
select rls_test.affects('author deletes a subscriber', $$delete from public.subscribers where email = 'sprig-rls-fan@example.test'$$, 1);
select rls_test.eq('the subscriber is gone', $$select count(*) from public.subscribers where email = 'sprig-rls-fan@example.test'$$, '0');
select rls_test.fails('nobody edits subscribers', $$update public.subscribers set email = 'sprig-rls-x@example.test' where true$$, '42501');
select rls_test.fails('not even the author inserts subscribers directly',
  $$insert into public.subscribers (email) values ('sprig-rls-direct@example.test')$$, '42501');

-- profile: the author cannot demote themselves through the API either
select rls_test.fails('author cannot change own role', $$update public.profiles set role = 'reader' where id = '11111111-1111-4111-8111-111111111111'$$, '42501');
select rls_test.affects('author edits own bio', $$update public.profiles set bio = 'Fixture author bio' where id = '11111111-1111-4111-8111-111111111111'$$, 1);

-- ===========================================================================================================
-- 7. R1 again: unlike keeps the like notification (no delete, no new row)
-- ===========================================================================================================
reset role; select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true); set local role authenticated;

select rls_test.affects('R1 unlikes', $$delete from public.post_likes where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, 1);
select rls_test.eq('like_count back to zero',
  $$select like_count::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a1'$$, '0');
select rls_test.works('R1 likes again', $$insert into public.post_likes (post_id) values ('a0000000-0000-4000-8000-0000000000a1')$$);
select rls_test.affects('R1 unlikes again', $$delete from public.post_likes where post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, 1);

reset role; select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true); set local role authenticated;
select rls_test.eq('R1''s like notification survived unlike + re-like + unlike as exactly one row',
  $$select count(*) from public.notifications where kind = 'like' and actor_id = '22222222-2222-4222-8222-222222222222' and post_id = 'a0000000-0000-4000-8000-0000000000a1'$$, '1');

-- ===========================================================================================================
-- 8. Defence in depth: the role guard trigger holds even if a column grant slipped in later (role: postgres)
-- ===========================================================================================================
reset role;
grant update (role) on public.profiles to authenticated;

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true); set local role authenticated;
select rls_test.fails('guard trigger blocks a reader promoting themselves',
  $$update public.profiles set role = 'author' where id = '22222222-2222-4222-8222-222222222222'$$, '42501', '%cannot be changed from the API%');

reset role; select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true); set local role authenticated;
select rls_test.fails('guard trigger blocks the author demoting themselves',
  $$update public.profiles set role = 'reader' where id = '11111111-1111-4111-8111-111111111111'$$, '42501', '%cannot be changed from the API%');

reset role;
revoke update (role) on public.profiles from authenticated;
select rls_test.eq('temporary column grant is gone', $$select has_column_privilege('authenticated', 'public.profiles', 'role', 'update')::text$$, 'false');

-- notifications only ever go to the author (scoped to the fixture posts)
select rls_test.eq('notifications on the fixture posts only ever go to the author',
  $$select count(*) from public.notifications
    where post_id in ('a0000000-0000-4000-8000-0000000000a1', 'a0000000-0000-4000-8000-0000000000a2', 'a0000000-0000-4000-8000-0000000000a3')
      and user_id <> '11111111-1111-4111-8111-111111111111'$$, '0');
select rls_test.eq('views of a draft were not bumped',
  $$select views::text from public.posts where id = 'a0000000-0000-4000-8000-0000000000a2'$$, '0');

-- ===========================================================================================================
-- 9. Storage (skipped when the storage schema is not present). The size / mime limits are enforced by the Storage
--    API, not by SQL, so only bucket config and who-may-write-where are checked here.
-- ===========================================================================================================
do $do$
begin
  if to_regclass('storage.objects') is null then
    raise notice 'skip - storage schema not present';
    return;
  end if;
  perform rls_test.eq('covers bucket: public, 5 MB, images only',
    $$select "public"::text || ',' || file_size_limit::text || ',' || array_to_string(allowed_mime_types, '|')
      from storage.buckets where id = 'covers'$$, 'true,5242880,image/jpeg|image/png|image/webp|image/avif');
  perform rls_test.eq('avatars bucket: public, 2 MB, images only',
    $$select "public"::text || ',' || file_size_limit::text || ',' || array_to_string(allowed_mime_types, '|')
      from storage.buckets where id = 'avatars'$$, 'true,2097152,image/jpeg|image/png|image/webp|image/avif');
  perform rls_test.eq('storage.objects has the four Sprig policies',
    $$select count(*) from pg_policies where schemaname = 'storage' and tablename = 'objects'
      and policyname in ('sprig_objects_select', 'sprig_objects_insert', 'sprig_objects_update', 'sprig_objects_delete')$$, '4');
end $do$;

reset role; select set_config('request.jwt.claims', '{"role":"anon"}', true); set local role anon;
do $do$
begin
  if to_regclass('storage.objects') is null then return; end if;
  perform rls_test.fails('anon cannot upload a cover', $$insert into storage.objects (bucket_id, name) values ('covers', 'rls-test/a.jpg')$$, '42501');
  perform rls_test.fails('anon cannot upload an avatar', $$insert into storage.objects (bucket_id, name) values ('avatars', '22222222-2222-4222-8222-222222222222/a.png')$$, '42501');
end $do$;

reset role; select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true); set local role authenticated;
do $do$
begin
  if to_regclass('storage.objects') is null then return; end if;
  perform rls_test.fails('reader cannot upload a cover', $$insert into storage.objects (bucket_id, name) values ('covers', 'rls-test/a.jpg')$$, '42501', '%row-level security%');
  perform rls_test.works('reader uploads own avatar', $$insert into storage.objects (bucket_id, name) values ('avatars', '22222222-2222-4222-8222-222222222222/a.png')$$);
  perform rls_test.fails('reader cannot write into another user''s avatar folder', $$insert into storage.objects (bucket_id, name) values ('avatars', '33333333-3333-4333-8333-333333333333/a.png')$$, '42501', '%row-level security%');
  perform rls_test.fails('root-level avatar file is rejected', $$insert into storage.objects (bucket_id, name) values ('avatars', 'a.png')$$, '42501', '%row-level security%');
  perform rls_test.fails('nested avatar folder is rejected', $$insert into storage.objects (bucket_id, name) values ('avatars', '22222222-2222-4222-8222-222222222222/x/a.png')$$, '42501', '%row-level security%');
end $do$;

-- anonymous sign-in cannot upload into its own avatar folder; the same user without the claim can
reset role; select set_config('request.jwt.claims', '{"sub":"88888888-8888-4888-8888-888888888888","role":"authenticated","is_anonymous":true}', true); set local role authenticated;
do $do$
begin
  if to_regclass('storage.objects') is null then return; end if;
  perform rls_test.fails('anonymous sign-in cannot upload an avatar', $$insert into storage.objects (bucket_id, name) values ('avatars', '88888888-8888-4888-8888-888888888888/a.png')$$, '42501', '%row-level security%');
end $do$;
reset role; select set_config('request.jwt.claims', '{"sub":"88888888-8888-4888-8888-888888888888","role":"authenticated","is_anonymous":false}', true); set local role authenticated;
do $do$
begin
  if to_regclass('storage.objects') is null then return; end if;
  perform rls_test.works('control: the same user with is_anonymous = false can upload an avatar', $$insert into storage.objects (bucket_id, name) values ('avatars', '88888888-8888-4888-8888-888888888888/a.png')$$);
end $do$;

reset role; select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true); set local role authenticated;
do $do$
begin
  if to_regclass('storage.objects') is null then return; end if;
  perform rls_test.works('author uploads a cover', $$insert into storage.objects (bucket_id, name) values ('covers', 'rls-test/cover.jpg')$$);
  perform rls_test.fails('author cannot write into a reader''s avatar folder', $$insert into storage.objects (bucket_id, name) values ('avatars', '22222222-2222-4222-8222-222222222222/hijack.png')$$, '42501', '%row-level security%');
end $do$;

-- ===========================================================================================================
-- 10. Database-level comment rate limit (private.limit_comment_rate): API roles (anon / authenticated) get 20 comments
--     per user per rolling 5 minutes; postgres and service_role (imports, maintenance) are not limited. Runs last so its
--     extra comments and notifications cannot disturb the counters asserted above. The limit is keyed on the database
--     role, not on "is the author": an author using the API is limited like anyone else.
-- ===========================================================================================================
reset role;
grant usage on schema rls_test to service_role;
grant execute on all functions in schema rls_test to service_role;
insert into auth.users (id, aud, role, email, raw_user_meta_data) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'authenticated', 'authenticated', 'sprig-rls-flood@example.test', '{}'),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'authenticated', 'authenticated', 'sprig-rls-old@example.test', '{}');
-- 20 comments by the "old" user that fall outside the 5-minute window (inserted as postgres, which is not limited)
insert into public.comments (post_id, user_id, body, created_at)
select 'a0000000-0000-4000-8000-0000000000a1', 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'old comment ' || g, now() - interval '6 minutes'
from generate_series(1, 20) g;

select rls_test.eq('the comment rate-limit trigger is installed on public.comments',
  $$select count(*) from pg_trigger where tgrelid = 'public.comments'::regclass and tgname = 'comments_rate_limit' and not tgisinternal$$, '1');

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}', true); set local role authenticated;
select rls_test.works('a reader can post 20 comments within 5 minutes',
  $$insert into public.comments (post_id, body) select 'a0000000-0000-4000-8000-0000000000a1', 'flood ' || g from generate_series(1, 20) g$$);
select rls_test.eq('...and all 20 were stored',
  $$select count(*) from public.comments where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$, '20');
select rls_test.fails('the 21st comment within 5 minutes is refused (P0001) for an authenticated user',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'flood 21')$$, 'P0001', '%commenting too quickly%');
select rls_test.eq('...and the refused comment was not stored',
  $$select count(*) from public.comments where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$, '20');

-- rolling window and per-user scope
reset role; select set_config('request.jwt.claims', '{"sub":"dddddddd-dddd-4ddd-8ddd-dddddddddddd","role":"authenticated"}', true); set local role authenticated;
select rls_test.works('comments older than the 5-minute window do not count (20 old ones, a new comment is accepted)',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'fresh comment after the window')$$);
reset role; select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true); set local role authenticated;
select rls_test.works('the limit is per user: another reader is not affected by the flood',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'unaffected reader')$$);

-- postgres (SQL editor, imports) and service_role are not limited: the same flooding user gets a 21st and a 22nd comment
reset role;
select rls_test.works('postgres is not limited: a 21st comment for the same user goes through',
  $$insert into public.comments (post_id, user_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'postgres import 21')$$);
set local role service_role;
select rls_test.works('service_role is not limited: a 22nd comment for the same user goes through',
  $$insert into public.comments (post_id, user_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'service_role import 22')$$);
reset role;
select rls_test.eq('...and both privileged comments were stored (22 for the flooding user)',
  $$select count(*) from public.comments where user_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'$$, '22');
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb","role":"authenticated"}', true); set local role authenticated;
select rls_test.fails('the flooding user is still refused through the API afterwards (P0001)',
  $$insert into public.comments (post_id, body) values ('a0000000-0000-4000-8000-0000000000a1', 'flood 23')$$, 'P0001', '%commenting too quickly%');

-- ===========================================================================================================
reset role;
do $do$ begin raise notice 'ALL RLS TESTS PASSED'; end $do$;
-- also a result row (see rls_test.tick): clients that drop NOTICEs still see the verdict and the assertion count
select 'ALL RLS TESTS PASSED: ' || current_setting('rls_test.n') || ' assertions' as result;
rollback;
