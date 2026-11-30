-- Sprig Phase 2 -- one author, closed email sign-ups.
--
-- The blog has a single author whose account the owner creates in the Supabase dashboard (Authentication > Users) and then
-- promotes (see supabase/README.md). Readers sign in with Google. The app has no create-account page, but the publishable
-- key is public, so anyone could still POST /auth/v1/signup. This trigger closes that door at the database: once an author
-- exists, any new auth.users row whose provider is 'email' is refused. Google (and other OAuth) sign-ins are untouched.
--
-- Order of operations for the owner: create the author's email user -> promote them to author (the window before that
-- is the only time email sign-ups are open). To add or replace the author later: demote the old author to 'reader'
-- first (or `alter table auth.users disable trigger sprig_block_email_signups` for the moment you create the new user).
--
-- GoTrue reports a raised exception here as a generic "Database error saving new user"; nothing in the app offers sign-up,
-- so no one sees that message in normal use. Rows with no provider (SQL fixtures, tests) pass.

create or replace function private.block_email_signups()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_app_meta_data ->> 'provider' = 'email'
     and exists (select 1 from public.profiles p where p.role = 'author') then
    raise exception 'Sign-ups with email are closed.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function private.block_email_signups() from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_trigger t
    where t.tgrelid = 'auth.users'::regclass
      and t.tgname = 'sprig_block_email_signups'
      and not t.tgisinternal
  ) then
    create trigger sprig_block_email_signups
      before insert on auth.users
      for each row execute function private.block_email_signups();
  end if;
end
$$;
