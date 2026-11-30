// Pure helpers for the site-wide "chrome" data (the author and the topic list). No React, no server-only: importable
// from Server Components, client components and the root layout alike. The React side (provider + hooks) lives in
// src/components/shell/site-data.tsx.
import type { Author, Topic } from "./types";

/**
 * The slice of the author that client components need (name, handle, initial, bio). The long-form `about` text, links
 * and join date stay on the server: the root layout serialises this object into every page, so it is kept small.
 */
export type SiteAuthor = Pick<Author, "handle" | "name" | "initial" | "bio">;

export const toSiteAuthor = ({ handle, name, initial, bio }: Author): SiteAuthor => ({ handle, name, initial, bio });

/** "build-notes" -> "Build notes": what an unknown topic slug renders as instead of the raw slug. */
export function humanizeSlug(slug: string): string {
  const words = slug.replace(/[-_]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : slug;
}

/** Label of a topic, or a humanised slug when the topic is not in the list (deleted, or a post saved before it existed). */
export function topicLabelFor(topics: readonly Pick<Topic, "slug" | "label">[], slug: string): string {
  return topics.find((topic) => topic.slug === slug)?.label ?? humanizeSlug(slug);
}
