-- Sprig demo seed (Phase 2 / W1). FICTIONAL content only, mirrors src/lib/blog/data.ts:
-- 5 topics, 6 articles, 4 notes, their tags. No real people, no emails, no auth users.
--
-- Local only: `supabase db reset` runs this automatically. Do NOT run it against the live project unless you want
-- the demo posts there.
--
-- Idempotent: every insert is `on conflict do nothing`, so re-running changes nothing (existing rows are never
-- overwritten, so edits made later are safe). Posts use fixed ids so tags can reference them.
--
-- Runs as postgres, so it bypasses RLS and the column grants. Consequences:
--   * Cover/image paths ('demo/cafe-table.jpg', ...) are PLACEHOLDERS: no object exists in the `covers` bucket for
--     them. Upload files at those paths (or edit posts.cover_path) to see real images.
--   * like_count and views are copied from the mock data so the UI looks alive. There are no matching like rows;
--     real likes add to / subtract from these numbers (the counter never drops below 0).
--   * comment_count stays 0 and there are NO comments: comments need real auth users, which a seed must not create.
--     To demo comments, sign up a few test users (Auth dashboard) and insert rows by hand, e.g.
--       insert into public.comments (post_id, user_id, body)
--       values ('5eed0000-0000-4000-8000-000000000001', '<test-user-uuid>', 'Undo instead of confirm should be a law.');
--     The triggers then maintain comment_count and notify the author.

-- ---------------------------------------------------------------------------------------------------------------
-- topics
-- ---------------------------------------------------------------------------------------------------------------
insert into public.topics (slug, label, description, sort) values
  ('craft',  'Craft',       'How things get made.',                   10),
  ('design', 'Design',      'Interfaces, type and taste.',            20),
  ('tools',  'Tools',       'Software I use and build.',              30),
  ('habits', 'Habits',      'Routines that keep the work going.',     40),
  ('notes',  'Build notes', 'Progress logs from current projects.',   50)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------------------------------------------
-- articles (body is markdown; the mock's paragraph array is joined with blank lines)
-- ---------------------------------------------------------------------------------------------------------------
insert into public.posts
  (id, kind, slug, title, excerpt, body, cover_path, series, reading_minutes, status, published_at, created_at, views, like_count)
values
  ('5eed0000-0000-4000-8000-000000000001', 'article', 'the-case-for-slow-software', 'The case for slow software',
   'Fast is a feature. Calm is a product. Why the best tools feel like they have time for you.',
   $md$Every product meeting eventually asks the same question: how do we make it faster? It is a good question. It is rarely the right first one.

## Speed is a floor, not a ceiling

Below a certain threshold, slowness is a bug. Above it, the returns fall off a cliff. What people remember is whether the tool felt **calm** while they used it.

> The best tools feel like they have time for you.

Calm comes from predictability: things stay where you left them, nothing jumps, and every animation explains a change instead of decorating it.

## What this looks like in practice

Fewer modals. Defaults that respect yesterday's choices. Undo instead of confirm. A `save` that never needs a spinner because it happened while you were typing.

None of this shows up in a benchmark. All of it shows up in whether people come back tomorrow.$md$,
   'demo/cafe-table.jpg', 'Slow Tech', 7, 'published', '2026-11-15T08:10:00Z', '2026-11-15T08:10:00Z', 3120, 214),

  ('5eed0000-0000-4000-8000-000000000002', 'article', 'notes-from-a-small-studio', 'Notes from a small studio',
   'What three people and one shared calendar taught me about shipping without a roadmap.',
   $md$We are three people. We have no roadmap, one shared calendar and a rule that nobody works on Fridays.

## The calendar is the roadmap

If it is not on the calendar, it is not happening. That one constraint killed more bad ideas than any planning ritual we tried.

## Small means fast feedback

When the person who wrote the bug also answers the support email, the bug gets fixed before lunch.$md$,
   'demo/studio-desk.jpg', null, 6, 'published', '2026-11-14T15:30:00Z', '2026-11-14T15:30:00Z', 1980, 132),

  ('5eed0000-0000-4000-8000-000000000003', 'article', 'type-that-breathes', 'Type that breathes',
   'Rounded sans, generous line height and room to rest: setting text people actually finish.',
   $md$Most reading problems are spacing problems wearing a font costume.

## Three numbers

Measure around 65 characters. Line height around 1.6 for body text. Paragraph spacing a little more than one line. Get these right and almost any decent typeface works.

> Good type is invisible until it is missing.$md$,
   'demo/open-book.jpg', 'Slow Tech', 5, 'published', '2026-11-12T10:00:00Z', '2026-11-12T10:00:00Z', 4410, 301),

  ('5eed0000-0000-4000-8000-000000000004', 'article', 'write-every-day-badly', 'Write every day (badly)',
   'A streak is just kindness repeated. How a 10-minute rule got me to 200 days.',
   $md$The rule is ten minutes. Not ten good minutes. Ten minutes.

Most days the ten minutes become forty. Some days they stay ten and produce nothing worth keeping. The streak does not care, and that is the point.$md$,
   'demo/notebook-writing.jpg', null, 4, 'published', '2026-11-09T07:45:00Z', '2026-11-09T07:45:00Z', 1240, 88),

  ('5eed0000-0000-4000-8000-000000000005', 'article', 'my-desk-setup-2026', 'My desk setup, 2026 edition',
   'One screen, one notebook, zero notifications. The tools that survived another year.',
   $md$Every year I remove one thing from my desk. This year it was the second monitor.

## What stayed

A paper notebook, a timer, a keyboard I stopped thinking about years ago, and an editor with every plugin I do not use turned off.$md$,
   'demo/desk-setup.jpg', null, 8, 'published', '2026-11-05T12:00:00Z', '2026-11-05T12:00:00Z', 2890, 176),

  ('5eed0000-0000-4000-8000-000000000006', 'article', 'building-sprig-week-3',
   'Building Sprig, week 3: bookmarks, a calmer editor and no infinite scroll',
   'Bookmarks that keep your place, a calmer editor, and why the home page has no infinite scroll.',
   $md$This week bookmarks landed. Save any post and it remembers where you stopped reading.

## No infinite scroll

The feed ends. There is a 'you're all caught up' card and then nothing. It feels strange for about a day.$md$,
   'demo/laptop-typing.jpg', 'Building Sprig', 5, 'published', '2026-11-02T18:20:00Z', '2026-11-02T18:20:00Z', 990, 64)
on conflict do nothing;

-- ---------------------------------------------------------------------------------------------------------------
-- notes (body is the whole post, max 280 chars; image_path optional)
-- ---------------------------------------------------------------------------------------------------------------
insert into public.posts
  (id, kind, body, image_path, status, published_at, created_at, views, like_count)
values
  ('5eed0000-0000-4000-8000-000000000011', 'note',
   'Shipped bookmarks today. Save anything worth a second read, and it keeps your place. Small feature, big calm.',
   null, 'published', '2026-11-15T11:40:00Z', '2026-11-15T11:40:00Z', 610, 42),
  ('5eed0000-0000-4000-8000-000000000012', 'note',
   'Hot take: the best loading state is the one you never see because the data was already there.',
   'demo/red-coffee.jpg', 'published', '2026-11-14T09:05:00Z', '2026-11-14T09:05:00Z', 540, 37),
  ('5eed0000-0000-4000-8000-000000000013', 'note',
   'Day 200 of writing every day. Most of it was bad. All of it counted.',
   null, 'published', '2026-11-11T20:15:00Z', '2026-11-11T20:15:00Z', 820, 58),
  ('5eed0000-0000-4000-8000-000000000014', 'note',
   'Turned off every notification on my laptop for a week. Nothing broke. Several things got better.',
   'demo/forest-path.jpg', 'published', '2026-11-07T14:30:00Z', '2026-11-07T14:30:00Z', 300, 21)
on conflict do nothing;

-- ---------------------------------------------------------------------------------------------------------------
-- post_tags
-- ---------------------------------------------------------------------------------------------------------------
insert into public.post_tags (post_id, topic_slug) values
  ('5eed0000-0000-4000-8000-000000000001', 'design'),
  ('5eed0000-0000-4000-8000-000000000001', 'craft'),
  ('5eed0000-0000-4000-8000-000000000002', 'craft'),
  ('5eed0000-0000-4000-8000-000000000002', 'habits'),
  ('5eed0000-0000-4000-8000-000000000003', 'design'),
  ('5eed0000-0000-4000-8000-000000000004', 'habits'),
  ('5eed0000-0000-4000-8000-000000000005', 'tools'),
  ('5eed0000-0000-4000-8000-000000000006', 'notes'),
  ('5eed0000-0000-4000-8000-000000000006', 'tools'),
  ('5eed0000-0000-4000-8000-000000000011', 'notes'),
  ('5eed0000-0000-4000-8000-000000000012', 'design'),
  ('5eed0000-0000-4000-8000-000000000013', 'habits'),
  ('5eed0000-0000-4000-8000-000000000014', 'tools')
on conflict do nothing;
