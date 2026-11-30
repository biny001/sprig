-- Sprig Phase 2 -- database-level comment rate limit.
--
-- The server action throttles comments per user, but the anon key is public and a signed-in user can POST to
-- /rest/v1/comments directly with their own JWT, skipping the action. This trigger enforces the same ceiling where it
-- cannot be bypassed: at most 20 comments per user in any rolling 5 minutes (generous for people, hostile to floods).
-- Runs as the caller; counting uses the caller's own visible rows (comments_select shows them), which is all it needs.
-- API roles only: the SQL editor / service_role (maintenance, imports) are not limited.

create or replace function private.limit_comment_rate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated')
     and (
       select count(*)
       from public.comments c
       where c.user_id = new.user_id
         and c.created_at > now() - interval '5 minutes'
     ) >= 20 then
    raise exception 'You are commenting too quickly. Wait a few minutes and try again.'
      using errcode = 'P0001', hint = 'comment_rate_limit';
  end if;
  return new;
end;
$$;
revoke all on function private.limit_comment_rate() from public, anon, authenticated;

drop trigger if exists comments_rate_limit on public.comments;
create trigger comments_rate_limit
  before insert on public.comments
  for each row execute function private.limit_comment_rate();
