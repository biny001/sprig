// Mock content for Sprig. `data.ts` serves it when Supabase is not configured (no env vars), and client-reachable UI
// chrome reads `author` / `topics` / `readers` from here synchronously. Same exports as the old mock data layer.
// The author below is a PLACEHOLDER until we get the real name/bio from the blog owner.
import type { Article, Author, Comment, Note, Post, Reader, Topic } from "./types";

// Demo photos: real photographs (Unsplash License, credits in THIRD_PARTY_NOTICES.md) in public/demo, so the layout
// is judged with the kind of images people actually upload. Real posts use the author's uploads (see data.ts).

export const author: Author = {
  handle: "mara",
  name: "Mara Ellis",
  initial: "M",
  bio: "Writing about slow software, small studios and the craft of making things.",
  about: [
    "I build small, calm tools and write about what I learn along the way.",
    "Sprig is where the longer thoughts go: essays, build notes and the occasional half-finished idea.",
    "New posts land most weeks. Notes, the short ones, land whenever something is worth saying.",
  ],
  location: "Addis Ababa",
  joinedAt: "2024-03-02T00:00:00Z",
  links: [
    { label: "Newsletter", href: "#" },
    { label: "RSS", href: "/rss.xml" },
  ],
};

export const topics: Topic[] = [
  { slug: "craft", label: "Craft", description: "How things get made." },
  { slug: "design", label: "Design", description: "Interfaces, type and taste." },
  { slug: "tools", label: "Tools", description: "Software I use and build." },
  { slug: "habits", label: "Habits", description: "Routines that keep the work going." },
  { slug: "notes", label: "Build notes", description: "Progress logs from current projects." },
];

const p = (...paras: string[]) => paras;

const articles: Article[] = [
  {
    id: "a1", kind: "article", slug: "the-case-for-slow-software", title: "The case for slow software",
    excerpt: "Fast is a feature. Calm is a product. Why the best tools feel like they have time for you.",
    cover: "/demo/cafe-table.jpg", readingMinutes: 7, series: "Slow Tech",
    publishedAt: "2026-11-15T08:10:00Z", tags: ["design", "craft"], likes: 214, comments: 3, views: 3120,
    body: p(
      "Every product meeting eventually asks the same question: how do we make it faster? It is a good question. It is rarely the right first one.",
      "## Speed is a floor, not a ceiling",
      "Below a certain threshold, slowness is a bug. Above it, the returns fall off a cliff. What people remember is whether the tool felt **calm** while they used it.",
      "> The best tools feel like they have time for you.",
      "Calm comes from predictability: things stay where you left them, nothing jumps, and every animation explains a change instead of decorating it.",
      "## What this looks like in practice",
      "Fewer modals. Defaults that respect yesterday's choices. Undo instead of confirm. A `save` that never needs a spinner because it happened while you were typing.",
      "None of this shows up in a benchmark. All of it shows up in whether people come back tomorrow.",
    ),
  },
  {
    id: "a2", kind: "article", slug: "notes-from-a-small-studio", title: "Notes from a small studio",
    excerpt: "What three people and one shared calendar taught me about shipping without a roadmap.",
    cover: "/demo/studio-desk.jpg", readingMinutes: 6,
    publishedAt: "2026-11-14T15:30:00Z", tags: ["craft", "habits"], likes: 132, comments: 2, views: 1980,
    body: p(
      "We are three people. We have no roadmap, one shared calendar and a rule that nobody works on Fridays.",
      "## The calendar is the roadmap",
      "If it is not on the calendar, it is not happening. That one constraint killed more bad ideas than any planning ritual we tried.",
      "## Small means fast feedback",
      "When the person who wrote the bug also answers the support email, the bug gets fixed before lunch.",
    ),
  },
  {
    id: "a3", kind: "article", slug: "type-that-breathes", title: "Type that breathes",
    excerpt: "Rounded sans, generous line height and room to rest: setting text people actually finish.",
    cover: "/demo/open-book.jpg", readingMinutes: 5, series: "Slow Tech",
    publishedAt: "2026-11-12T10:00:00Z", tags: ["design"], likes: 301, comments: 3, views: 4410,
    body: p(
      "Most reading problems are spacing problems wearing a font costume.",
      "## Three numbers",
      "Measure around 65 characters. Line height around 1.6 for body text. Paragraph spacing a little more than one line. Get these right and almost any decent typeface works.",
      "> Good type is invisible until it is missing.",
    ),
  },
  {
    id: "a4", kind: "article", slug: "write-every-day-badly", title: "Write every day (badly)",
    excerpt: "A streak is just kindness repeated. How a 10-minute rule got me to 200 days.",
    cover: "/demo/notebook-writing.jpg", readingMinutes: 4,
    publishedAt: "2026-11-09T07:45:00Z", tags: ["habits"], likes: 88, comments: 2, views: 1240,
    body: p(
      "The rule is ten minutes. Not ten good minutes. Ten minutes.",
      "Most days the ten minutes become forty. Some days they stay ten and produce nothing worth keeping. The streak does not care, and that is the point.",
    ),
  },
  {
    id: "a5", kind: "article", slug: "my-desk-setup-2026", title: "My desk setup, 2026 edition",
    excerpt: "One screen, one notebook, zero notifications. The tools that survived another year.",
    cover: "/demo/desk-setup.jpg", readingMinutes: 8,
    publishedAt: "2026-11-05T12:00:00Z", tags: ["tools"], likes: 176, comments: 3, views: 2890,
    body: p(
      "Every year I remove one thing from my desk. This year it was the second monitor.",
      "## What stayed",
      "A paper notebook, a timer, a keyboard I stopped thinking about years ago, and an editor with every plugin I do not use turned off.",
    ),
  },
  {
    id: "a6", kind: "article", slug: "building-sprig-week-3", title: "Building Sprig, week 3: bookmarks, a calmer editor and no infinite scroll",
    excerpt: "Bookmarks that keep your place, a calmer editor, and why the home page has no infinite scroll.",
    cover: "/demo/laptop-typing.jpg", readingMinutes: 5, series: "Building Sprig",
    publishedAt: "2026-11-02T18:20:00Z", tags: ["notes", "tools"], likes: 64, comments: 2, views: 990,
    body: p(
      "This week bookmarks landed. Save any post and it remembers where you stopped reading.",
      "## No infinite scroll",
      "The feed ends. There is a 'you're all caught up' card and then nothing. It feels strange for about a day.",
    ),
  },
];

const notes: Note[] = [
  { id: "n1", kind: "note", publishedAt: "2026-11-15T11:40:00Z", tags: ["notes"], likes: 42, comments: 3, views: 610,
    text: "Shipped bookmarks today. Save anything worth a second read, and it keeps your place. Small feature, big calm." },
  { id: "n2", kind: "note", publishedAt: "2026-11-14T09:05:00Z", tags: ["design"], likes: 37, comments: 3, views: 540,
    text: "Hot take: the best loading state is the one you never see because the data was already there.", image: "/demo/red-coffee.jpg" },
  { id: "n3", kind: "note", publishedAt: "2026-11-11T20:15:00Z", tags: ["habits"], likes: 58, comments: 4, views: 820,
    text: "Day 200 of writing every day. Most of it was bad. All of it counted." },
  { id: "n4", kind: "note", publishedAt: "2026-11-07T14:30:00Z", tags: ["tools"], likes: 21, comments: 2, views: 300,
    text: "Turned off every notification on my laptop for a week. Nothing broke. Several things got better.", image: "/demo/forest-path.jpg" },
];

export const readers: Reader[] = [
  { handle: "rowan", name: "Rowan Avery", initial: "R" },
  { handle: "mira", name: "Mira Solberg", initial: "M" },
  { handle: "dax", name: "Dax Holloway", initial: "D" },
  { handle: "kenji", name: "Kenji Nakamura", initial: "K" },
  { handle: "lena", name: "Lena Brooks", initial: "L" },
  { handle: "oscar", name: "Oscar Hale", initial: "O" },
  { handle: "ines", name: "Ines Moreau", initial: "I" },
  { handle: "tobi", name: "Tobi Adeyemi", initial: "T" },
];

// Post.comments counts (articles and notes) are kept equal to these rows.
const comments: Comment[] = [
  { id: "c1", postId: "a1", reader: readers[0], text: "Undo instead of confirm should be a law.", createdAt: "2026-11-15T09:12:00Z", likes: 12 },
  { id: "c2", postId: "a1", reader: readers[1], text: "Saving this one for the next product meeting.", createdAt: "2026-11-15T10:03:00Z", likes: 7 },
  { id: "c3", postId: "a1", reader: readers[3], text: "The bit about animations explaining a change is so true.", createdAt: "2026-11-15T11:20:00Z", likes: 4 },
  { id: "c4", postId: "a2", reader: readers[4], text: "No-work Fridays is the dream. How do clients take it?", createdAt: "2026-11-14T17:02:00Z", likes: 6 },
  { id: "c5", postId: "a2", reader: readers[5], text: "The calendar-as-roadmap idea is going straight into our team doc.", createdAt: "2026-11-14T19:45:00Z", likes: 3 },
  { id: "c6", postId: "a3", reader: readers[2], text: "65 characters changed my life, unironically.", createdAt: "2026-11-12T13:40:00Z", likes: 19 },
  { id: "c7", postId: "a3", reader: readers[6], text: "Spacing problems wearing a font costume. Stealing that line.", createdAt: "2026-11-12T15:10:00Z", likes: 11 },
  { id: "c8", postId: "a3", reader: readers[0], text: "Would love a follow-up on headings.", createdAt: "2026-11-13T08:30:00Z", likes: 5 },
  { id: "c9", postId: "a4", reader: readers[7], text: "Ten minutes is such a kind rule. Starting tomorrow.", createdAt: "2026-11-09T09:00:00Z", likes: 8 },
  { id: "c10", postId: "a4", reader: readers[1], text: "Day 12 for me. Most of it is bad. All of it counts.", createdAt: "2026-11-10T07:15:00Z", likes: 6 },
  { id: "c11", postId: "a5", reader: readers[3], text: "Removing the second monitor is brave.", createdAt: "2026-11-05T14:40:00Z", likes: 9 },
  { id: "c12", postId: "a5", reader: readers[4], text: "Which keyboard is it?", createdAt: "2026-11-05T16:05:00Z", likes: 2 },
  { id: "c13", postId: "a5", reader: readers[2], text: "Every-plugin-off editor gang.", createdAt: "2026-11-06T10:12:00Z", likes: 4 },
  { id: "c14", postId: "a6", reader: readers[5], text: "The 'all caught up' card is my favourite feature.", createdAt: "2026-11-02T20:00:00Z", likes: 7 },
  { id: "c15", postId: "a6", reader: readers[6], text: "Bookmarks with my place kept got me back into reading. Thank you.", createdAt: "2026-11-03T08:45:00Z", likes: 10 },
  { id: "c16", postId: "n1", reader: readers[0], text: "Keeping my place is the best part. Already saved four.", createdAt: "2026-11-15T12:05:00Z", likes: 6 },
  { id: "c17", postId: "n1", reader: readers[4], text: "Finally a reading list I will actually read.", createdAt: "2026-11-15T13:30:00Z", likes: 9 },
  { id: "c18", postId: "n1", reader: readers[7], text: "\"Big calm\" is the whole brand. Love it.", createdAt: "2026-11-15T16:48:00Z", likes: 3 },
  { id: "c19", postId: "n2", reader: readers[2], text: "Prefetch on hover has spoiled me for everything else.", createdAt: "2026-11-14T09:40:00Z", likes: 5 },
  { id: "c20", postId: "n2", reader: readers[1], text: "Counterpoint: a good skeleton beats a flash of nothing.", createdAt: "2026-11-14T11:15:00Z", likes: 4 },
  { id: "c21", postId: "n2", reader: readers[3], text: "Optimistic UI gang, checking in.", createdAt: "2026-11-14T14:02:00Z", likes: 2 },
  { id: "c22", postId: "n3", reader: readers[6], text: "Congrats on 200! \"All of it counted\" is going on a sticky note.", createdAt: "2026-11-11T20:40:00Z", likes: 11 },
  { id: "c23", postId: "n3", reader: readers[5], text: "Day 31 here. Most of it was bad too.", createdAt: "2026-11-11T21:55:00Z", likes: 7 },
  { id: "c24", postId: "n3", reader: readers[0], text: "This is the note I needed today.", createdAt: "2026-11-12T07:20:00Z", likes: 4 },
  { id: "c25", postId: "n3", reader: readers[1], text: "Would read a whole post about the worst days.", createdAt: "2026-11-12T09:10:00Z", likes: 3 },
  { id: "c26", postId: "n4", reader: readers[3], text: "Doing this tomorrow. Chat can wait.", createdAt: "2026-11-07T15:05:00Z", likes: 5 },
  { id: "c27", postId: "n4", reader: readers[4], text: "Which one did you miss the least?", createdAt: "2026-11-07T18:30:00Z", likes: 2 },
];

const byNewest = (a: { publishedAt: string }, b: { publishedAt: string }) => b.publishedAt.localeCompare(a.publishedAt);

export const getPosts = async (kind?: Post["kind"]): Promise<Post[]> =>
  [...articles, ...notes].filter((x) => !kind || x.kind === kind).sort(byNewest);
export const getArticles = async (): Promise<Article[]> => [...articles].sort(byNewest);
export const getArticle = async (slug: string): Promise<Article | null> => articles.find((a) => a.slug === slug) ?? null;
export const getNotes = async (): Promise<Note[]> => [...notes].sort(byNewest);
export const getNote = async (id: string): Promise<Note | null> => notes.find((n) => n.id === id) ?? null;
export const getPostsByTag = async (tag: string): Promise<Post[]> => (await getPosts()).filter((x) => x.tags.includes(tag));
export const getTopic = async (slug: string): Promise<Topic | null> => topics.find((t) => t.slug === slug) ?? null;
export const getPopularArticles = async (limit = 3): Promise<Article[]> => [...articles].sort((a, b) => b.views - a.views).slice(0, limit);
export const getComments = async (postId: string): Promise<Comment[]> => comments.filter((c) => c.postId === postId);
