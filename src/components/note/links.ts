// Where notes live. Pure + client-safe (feed cards, list rows and the note page all use these).
import type { Note, Post } from "@/lib/blog/types";

/**
 * Notes posted from the composer this session (id `local-…`) live only in the feed's client state until Phase 2
 * persists them, so they have no /n/[id] page: their links stay anchored in the home feed.
 */
export const isLocalNote = (note: Pick<Note, "id">) => note.id.startsWith("local-");

/** "/n/n1", or "/#post-local-…" for a composer note that has no page yet. */
export const noteHref = (note: Pick<Note, "id">) => (isLocalNote(note) ? `/#post-${note.id}` : `/n/${note.id}`);

/** Where a post lives: articles at /p/[slug], notes at /n/[id]. */
export const postHref = (post: Post) => (post.kind === "article" ? `/p/${post.slug}` : noteHref(post));

/** Note text cut at a word boundary for titles and labels ("Shipped bookmarks today. Save anything worth…"). */
export function noteTitle(text: string, max = 60) {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?-]+$/, "")}…`;
}
