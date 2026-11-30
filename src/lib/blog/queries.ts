// Supabase implementation of the public blog reads: queries + row -> domain type mapping (types.ts).
// Pure functions of an anon client, no caching and no env lookups: data.ts decides when to call them and caches the
// results. Everything here runs as the `anon` role, so RLS (published posts, topics, comments, author profile) is the
// real gate; the explicit `status = 'published'` filters are defence in depth and keep the partial indexes in play.
import type { PublicClient } from "@/lib/supabase/public";
import type { PostRow, ProfileRole, ProfileRow, TopicRow } from "@/lib/supabase/db-types";
import type { Article, Author, Comment, Note, Reader, Topic } from "./types";

/** Shown when an article has no cover (cover_path is optional in the database, `Article.cover` is not). */
export const COVER_PLACEHOLDER = "/cover-placeholder.svg";

/**
 * PostgREST caps one response (Supabase default: 1000 rows), so lists are read page by page instead of being silently
 * truncated. Assumes the project's max-rows setting is >= PAGE_SIZE; if it is ever lowered, lower this too.
 */
const PAGE_SIZE = 1000;

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Cheap guards so junk URL params never reach the database (and never create cache entries per junk value). */
export const isSlug = (value: string) => value.length <= 120 && SLUG_RE.test(value);
export const isUuid = (value: string) => UUID_RE.test(value);

// ---------------------------------------------------------------------------------------------------------------
// Mapping helpers
// ---------------------------------------------------------------------------------------------------------------

/** Postgres timestamptz comes back as "2026-11-15T08:10:00+00:00"; the app (and its string sorting) expects "...Z". */
export function toIso(value: string): string {
  const time = Date.parse(value);
  return Number.isNaN(time) ? value : new Date(time).toISOString();
}

/** Markdown is stored as ONE text column; the UI renders string[] paragraphs, split on blank lines. */
export function splitParagraphs(markdown: string): string[] {
  return markdown
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** Fallback when an author did not set reading_minutes: ~220 words a minute (same as the editor), at least 1 (the column's minimum). */
export function estimateReadingMinutes(markdown: string): number {
  const words = markdown.trim() ? markdown.trim().split(/\s+/).length : 0;
  return Math.min(600, Math.max(1, Math.round(words / 220)));
}

/**
 * Turns a stored media path into a URL the browser (and next/image) can load:
 *  - '/demo/x.jpg'  : a file in /public, returned unchanged (mock data and local demos);
 *  - 'demo/x.jpg'   : the seed's placeholder paths, which have no object in storage, map to '/demo/x.jpg';
 *  - anything else  : an object in the public `covers` bucket (storage public URL).
 */
export function resolveMediaUrl(client: PublicClient, path: string): string {
  if (path.startsWith("/")) return path;
  if (path.startsWith("demo/")) return `/${path}`;
  return client.storage.from("covers").getPublicUrl(path).data.publicUrl;
}

const initialOf = (text: string) => Array.from(text.trim())[0]?.toUpperCase() ?? "?";

type TagRows = { post_tags: { topic_slug: string }[] | null };

/** post_tags has no order column, so tags are sorted: stable output beats whatever order Postgres returns. */
const tagsOf = (row: TagRows): string[] => [...new Set((row.post_tags ?? []).map((t) => t.topic_slug))].sort();

type PostCommon = Pick<PostRow, "id" | "views" | "like_count" | "comment_count"> & { published_at: string | null } & TagRows;

export type ArticleRow = PostCommon &
  Pick<PostRow, "slug" | "title" | "excerpt" | "cover_path" | "series" | "reading_minutes"> & { body?: string };

export type NoteRow = PostCommon & Pick<PostRow, "body" | "image_path">;

export type CommentQueryRow = {
  id: string;
  post_id: string;
  body: string;
  like_count: number;
  created_at: string;
  profiles: { handle: string; name: string; role: ProfileRole } | null;
};

/** `null` for a row that cannot be shown (missing slug / title / date: the DB constraints make this impossible). */
export function toArticle(client: PublicClient, row: ArticleRow): Article | null {
  if (!row.slug || !row.title || !row.published_at) return null;
  return {
    id: row.id,
    kind: "article",
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? "",
    cover: row.cover_path ? resolveMediaUrl(client, row.cover_path) : COVER_PLACEHOLDER,
    // List queries leave `body` out (it is the heavy column and no list needs it): only getArticle() has the text.
    body: row.body === undefined ? [] : splitParagraphs(row.body),
    readingMinutes: row.reading_minutes ?? (row.body === undefined ? 1 : estimateReadingMinutes(row.body)),
    ...(row.series ? { series: row.series } : {}),
    publishedAt: toIso(row.published_at),
    tags: tagsOf(row),
    likes: row.like_count,
    comments: row.comment_count,
    views: row.views,
  };
}

export function toNote(client: PublicClient, row: NoteRow): Note | null {
  if (!row.published_at) return null;
  return {
    id: row.id,
    kind: "note",
    text: row.body,
    ...(row.image_path ? { image: resolveMediaUrl(client, row.image_path) } : {}),
    publishedAt: toIso(row.published_at),
    tags: tagsOf(row),
    likes: row.like_count,
    comments: row.comment_count,
    views: row.views,
  };
}

export const toTopic = (row: Pick<TopicRow, "slug" | "label" | "description">): Topic => ({
  slug: row.slug,
  label: row.label,
  description: row.description,
});

/** A comment whose author profile is not visible (deleted account) still renders, as a generic reader. */
const GHOST_READER: Reader = { handle: "reader", name: "Reader", initial: "R" };

export function toReader(profile: { handle: string; name: string } | null): Reader {
  if (!profile) return GHOST_READER;
  const name = profile.name.trim() || profile.handle;
  return { handle: profile.handle, name, initial: initialOf(name) };
}

export const toComment = (row: CommentQueryRow): Comment => ({
  id: row.id,
  postId: row.post_id,
  reader: toReader(row.profiles),
  // The badge follows the account's role, not its display name: a reader may pick any name, including the author's.
  isAuthor: row.profiles?.role === "author",
  text: row.body,
  createdAt: toIso(row.created_at),
  likes: row.like_count,
});

export function toAuthor(row: Pick<ProfileRow, "handle" | "name" | "bio" | "joined_at">): Author {
  const name = row.name.trim() || row.handle;
  return {
    handle: row.handle,
    name,
    initial: initialOf(name),
    bio: row.bio,
    // profiles has no long-form column yet; the About page hides that section when this is empty.
    about: [],
    joinedAt: toIso(row.joined_at),
    links: [{ label: "RSS", href: "/rss.xml" }],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------------------------------------------

function fail(what: string, error: { message: string }): never {
  throw new Error(`Supabase query failed (${what}): ${error.message}`);
}

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

async function readAll<T>(what: string, page: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) fail(what, error);
    const batch = data ?? [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) return rows;
  }
}

// Article lists leave `body` out; the article page loads it through fetchArticle().
const ARTICLE_LIST_COLUMNS =
  "id,slug,title,excerpt,cover_path,series,reading_minutes,published_at,views,like_count,comment_count,post_tags(topic_slug)";
const ARTICLE_FULL_COLUMNS = `${ARTICLE_LIST_COLUMNS},body`;
const NOTE_COLUMNS = "id,body,image_path,published_at,views,like_count,comment_count,post_tags(topic_slug)";

/** Published articles, newest first (no body text). */
export async function fetchArticles(client: PublicClient): Promise<Article[]> {
  const rows = await readAll("articles", (from, to) =>
    client
      .from("posts")
      .select(ARTICLE_LIST_COLUMNS)
      .eq("kind", "article")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to),
  );
  return rows.flatMap((row) => toArticle(client, row) ?? []);
}

export async function fetchArticle(client: PublicClient, slug: string): Promise<Article | null> {
  const { data, error } = await client
    .from("posts")
    .select(ARTICLE_FULL_COLUMNS)
    .eq("kind", "article")
    .eq("status", "published")
    .eq("slug", slug)
    .maybeSingle();
  if (error) fail(`article ${slug}`, error);
  return data ? toArticle(client, data) : null;
}

/** Published notes, newest first. */
export async function fetchNotes(client: PublicClient): Promise<Note[]> {
  const rows = await readAll("notes", (from, to) =>
    client
      .from("posts")
      .select(NOTE_COLUMNS)
      .eq("kind", "note")
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, to),
  );
  return rows.flatMap((row) => toNote(client, row) ?? []);
}

export async function fetchNote(client: PublicClient, id: string): Promise<Note | null> {
  const { data, error } = await client
    .from("posts")
    .select(NOTE_COLUMNS)
    .eq("kind", "note")
    .eq("status", "published")
    .eq("id", id)
    .maybeSingle();
  if (error) fail(`note ${id}`, error);
  return data ? toNote(client, data) : null;
}

export async function fetchTopics(client: PublicClient): Promise<Topic[]> {
  const { data, error } = await client
    .from("topics")
    .select("slug,label,description")
    .order("sort", { ascending: true })
    .order("slug", { ascending: true });
  if (error) fail("topics", error);
  return (data ?? []).map(toTopic);
}

/** Comments on a post, oldest first, with the commenter's public profile fields. */
export async function fetchComments(client: PublicClient, postId: string): Promise<Comment[]> {
  const { data, error } = await client
    .from("comments")
    .select("id,post_id,body,like_count,created_at,profiles!comments_user_id_fkey(handle,name,role)")
    .eq("post_id", postId)
    .order("created_at", { ascending: true })
    .order("id", { ascending: true });
  if (error) fail(`comments ${postId}`, error);
  return (data ?? []).map(toComment);
}

/** The profile with role = 'author' (the schema allows exactly one), or null before the owner has promoted anyone. */
export async function fetchAuthor(client: PublicClient): Promise<Author | null> {
  const { data, error } = await client
    .from("profiles")
    .select("handle,name,bio,joined_at")
    .eq("role", "author")
    .limit(1)
    .maybeSingle();
  if (error) fail("author", error);
  return data ? toAuthor(data) : null;
}
