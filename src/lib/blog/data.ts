// Public read API for the blog. Components and pages import ONLY from here (never from ./mock-data or ./queries).
//
// Source: with Supabase configured (NEXT_PUBLIC_SUPABASE_URL + a public key) every function reads Postgres through the
// cookie-free anon client; without env vars it serves the mock content, so the site keeps running before a project is
// connected. Signatures are the same in both modes.
//
// Caching: Supabase reads go through `unstable_cache` tagged per topic of data (see ./revalidate.ts), so the pages that
// use them stay static and regenerate only when an author action revalidates a tag, or every REVALIDATE_SECONDS.
// Nothing in this module reads cookies() / headers(); calling it never makes a page dynamic.
// Server-only. Client components get the author / topics from the root layout's SiteDataProvider
// (useAuthor() / useTopics() in components/shell/site-data.tsx), or as props from a server component.
//
// List functions (getArticles, getPosts, getPostsByTag, getPopularArticles) return articles with `body: []` to keep
// cache entries small: only getArticle(slug) carries the text. Everything else is complete.
import "server-only";
import { unstable_cache } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient, type PublicClient } from "@/lib/supabase/public";
import * as mock from "./mock-data";
import * as queries from "./queries";
import { BLOG_TAGS, commentsTag, REVALIDATE_SECONDS } from "./revalidate";
import type { Article, Author, Comment, Note, Post, Topic } from "./types";

/** Runs `load` once per cache lifetime. `keyParts` must be unique per query (args included). */
function cached<T>(keyParts: string[], tags: string[], load: (client: PublicClient) => Promise<T>): Promise<T> {
  return unstable_cache(() => load(createPublicClient()), ["blog", ...keyParts], {
    tags,
    revalidate: REVALIDATE_SECONDS,
  })();
}

const byNewest = (a: { publishedAt: string }, b: { publishedAt: string }) => b.publishedAt.localeCompare(a.publishedAt);

export async function getArticles(): Promise<Article[]> {
  if (!isSupabaseConfigured()) return mock.getArticles();
  return cached(["articles"], [BLOG_TAGS.posts], queries.fetchArticles);
}

export async function getNotes(): Promise<Note[]> {
  if (!isSupabaseConfigured()) return mock.getNotes();
  return cached(["notes"], [BLOG_TAGS.posts], queries.fetchNotes);
}

export async function getPosts(kind?: Post["kind"]): Promise<Post[]> {
  if (!isSupabaseConfigured()) return mock.getPosts(kind);
  const [articles, notes] = await Promise.all([
    kind === "note" ? [] : getArticles(),
    kind === "article" ? [] : getNotes(),
  ]);
  return [...articles, ...notes].sort(byNewest);
}

export async function getArticle(slug: string): Promise<Article | null> {
  if (!isSupabaseConfigured()) return mock.getArticle(slug);
  if (!queries.isSlug(slug)) return null;
  return cached(["article", slug], [BLOG_TAGS.posts], (client) => queries.fetchArticle(client, slug));
}

export async function getNote(id: string): Promise<Note | null> {
  if (!isSupabaseConfigured()) return mock.getNote(id);
  if (!queries.isUuid(id)) return null;
  return cached(["note", id], [BLOG_TAGS.posts], (client) => queries.fetchNote(client, id));
}

export async function getPostsByTag(tag: string): Promise<Post[]> {
  return (await getPosts()).filter((post) => post.tags.includes(tag));
}

export async function getTopics(): Promise<Topic[]> {
  if (!isSupabaseConfigured()) return mock.topics;
  return cached(["topics"], [BLOG_TAGS.topics], queries.fetchTopics);
}

export async function getTopic(slug: string): Promise<Topic | null> {
  return (await getTopics()).find((topic) => topic.slug === slug) ?? null;
}

export async function getPopularArticles(limit = 3): Promise<Article[]> {
  const articles = await getArticles();
  return [...articles].sort((a, b) => b.views - a.views).slice(0, limit);
}

export async function getComments(postId: string): Promise<Comment[]> {
  if (!isSupabaseConfigured()) return mock.getComments(postId);
  if (!queries.isUuid(postId)) return [];
  return cached(["comments", postId], [commentsTag(postId)], (client) => queries.fetchComments(client, postId));
}

/** The one author: the profile with role = 'author', or the mock author until the owner has promoted a profile. */
export async function getAuthor(): Promise<Author> {
  if (!isSupabaseConfigured()) return mock.author;
  const row = await cached(["author"], [BLOG_TAGS.author], queries.fetchAuthor);
  return row ?? mock.author;
}
