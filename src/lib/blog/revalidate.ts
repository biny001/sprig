// Cache tags + on-demand revalidation helpers for the public blog data (see data.ts).
//
// Strategy (Next 16 without Cache Components; docs: 01-app/02-guides/caching-without-cache-components.md and
// incremental-static-regeneration.md): public reads go through `unstable_cache` with the tags below, so pages stay
// statically prerendered (ISR). Two ways a page refreshes:
//   1. on demand: an author action calls one of the helpers below right after a write;
//   2. time-based: `REVALIDATE_SECONDS` is the safety net, and the ONLY path for like / comment counts and views
//      (a "like" must not regenerate the site, so it never calls these helpers).
//
// The helpers use `updateTag`, which expires the entry immediately so the author who just saved sees their own change
// (docs: 01-app/03-api-reference/04-functions/updateTag.md). `updateTag` works ONLY inside Server Actions. From a Route
// Handler or webhook call `revalidateTag(BLOG_TAGS.posts, { expire: 0 })` yourself instead.
import { updateTag } from "next/cache";

export const BLOG_TAGS = {
  /** Articles + notes: list, detail, tags, counts. */
  posts: "blog:posts",
  topics: "blog:topics",
  /** The profile with role = 'author' (name, bio, avatar). */
  author: "blog:author",
} as const;

/** Comment lists are tagged per post so a new comment only refreshes that post's page. */
export const commentsTag = (postId: string) => `blog:comments:${postId}`;

/** Safety-net lifetime of every cached public read, in seconds (also what keeps counts and views fresh). */
export const REVALIDATE_SECONDS = 300;

/** Call after publishing, editing, unpublishing or deleting a post (or changing its tags / cover). Server Actions only. */
export function revalidatePosts(): void {
  updateTag(BLOG_TAGS.posts);
}

/** Call after adding, renaming, reordering or deleting a topic. Server Actions only. */
export function revalidateTopics(): void {
  updateTag(BLOG_TAGS.topics);
  // Posts carry topic slugs and lists group by them, so refresh those too.
  updateTag(BLOG_TAGS.posts);
}

/** Call after the author edits their profile (name, bio, avatar). Server Actions only. */
export function revalidateAuthor(): void {
  updateTag(BLOG_TAGS.author);
}

/** Call after a comment is added or deleted on `postId`. Server Actions only. */
export function revalidateComments(postId: string): void {
  updateTag(commentsTag(postId));
}
