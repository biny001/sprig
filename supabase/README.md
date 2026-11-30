<!--
  SPRIG BACKEND: NOTES FOR APP DEVELOPERS (read before wiring supabase-js)
  ------------------------------------------------------------------------
  1. LIKES / BOOKMARKS: supabase-js `upsert()` on post_likes, comment_likes or bookmarks FAILS with 42501. Those
     tables deliberately have no UPDATE privilege and upsert needs it. Use `insert()` and treat error code 23505
     (already liked / bookmarked) as success. Unlike / unbookmark = `delete()`. (reading_progress is the exception:
     `upsert()` works there and a lower pct is silently ignored.)
  2. NEWSLETTER: clients cannot insert into `subscribers`. Call the RPC: `supabase.rpc('subscribe', { p_email })`.
     Invalid email -> error 22023. A duplicate is silently ignored (no error, nothing revealed). Throttle it in
     the server action (no rate limiting in the database).
  3. VIEWS: `supabase.rpc('increment_post_views', { post_id })`, once per page render, from a server action.
  4. DASHBOARD SETTINGS (Authentication): "Allow anonymous sign-ins" must stay OFF. Keep "Allow new users to sign up"
     ON (Google readers need it) and the Email provider ON (the author signs in with email + password). Email sign-ups
     by strangers are closed by a database trigger, not by this switch (see "One author" below). The policies also
     deny anonymous JWTs (is_anonymous = true) on every reader write, but that is a second layer.
  5. PROFILES are public: handle = 'u_' + 10 hex derived from the user id, name = signup display name or 'Reader'.
     Nothing is ever derived from the email address. Users can rename their handle / name / bio / avatar.
  6. NEVER put the service-role key in the browser or the repo. Server actions use the signed-in user's session.
-->

# supabase/

Postgres schema, RLS, triggers, storage and tests for Sprig.

| Path | What |
|---|---|
| `migrations/20261121000100_schema.sql` | tables, check constraints, indexes |
| `migrations/20261121000200_rls.sql` | grants, RLS policies, role guard, `private.is_author()` |
| `migrations/20261121000300_triggers.sql` | profile bootstrap, counts, notifications, `increment_post_views`, `subscribe` |
| `migrations/20261121000400_storage.sql` | `covers` and `avatars` buckets + `storage.objects` policies |
| `migrations/20261121000500_policy_initplan.sql` | advisor fixes: `(select auth.jwt())` form, revoke `rls_auto_enable()` |
| `migrations/20261121000600_comment_rate_limit.sql` | at most 20 comments per user per 5 minutes, enforced in the database |
| `migrations/20261121000700_close_email_signups.sql` | refuses email sign-ups once an author exists |
| `seed.sql` | fictional demo content (no users, no comments) |
| `tests/rls.sql` | anon / reader / author / anonymous-session test script, ends in ROLLBACK |

## One author

There is exactly one author. Readers sign in with Google; the author signs in with email and password at `/login`.
There is no create-account page, and the database refuses any other email sign-up.

Set up the author once:

1. Supabase dashboard, Authentication > Users > Add user > Create new user. Enter the author's email and a strong
   password and tick "Auto Confirm User". This works because no author exists yet, so email sign-ups are still open.
2. Right after, in the SQL editor, promote that account:
   ```sql
   update public.profiles set role = 'author' where id = '<author-auth-user-uuid>';
   ```
   (Find the id under Authentication > Users, or `select id, email from auth.users;`.)
3. From that moment `sprig_block_email_signups` rejects every new `auth.users` row whose provider is `email`. Google
   sign-ins are unaffected. A second author is impossible (partial unique index) and the API can never change `role`.

Replacing the author later: set the old author back to `reader`, create the new email user, promote them. If you only
need to add an email user without touching roles, temporarily run
`alter table auth.users disable trigger sprig_block_email_signups;` and re-enable it right after.

A forgotten author password is reset from the dashboard (Authentication > Users > the user > Send password recovery,
or set a new password there). The login page has no "forgot password" flow on purpose.

## Apply

Migrations are timestamp-ordered and meant to be applied once, in order, to an empty Sprig project.

- CLI: `supabase link --project-ref <ref>` then `supabase db push`
- or the Supabase MCP `apply_migration` tool, one file at a time, in the order above
- local stack: `supabase start` then `supabase db reset` (applies the migrations, then runs `seed.sql`)

Do not run `seed.sql` against the live project unless you want the demo posts there. After applying, run the
Supabase security and performance advisors and fix every warning except the two intentional ones (anon-executable
security definer functions `increment_post_views` and `subscribe`).

## Test

Run against a local or dev database only (the script inserts fixture rows into `auth.users`; it rolls everything back):

```
psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls.sql
```

Success ends with `NOTICE: ALL RLS TESTS PASSED` (and a final `ALL RLS TESTS PASSED: <n> assertions` row). The first
failure raises `FAIL: <what>` and stops. The last run on the live project: 256 assertions, all passed.
