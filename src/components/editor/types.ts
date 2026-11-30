// Plain data shapes shared by the /write server code (src/app/write/data.ts) and the editor components.
import type { ArticleStatus } from "@/lib/blog/author-rules";

/** The cover on the page. `path` is what the database stores; `url` is only what the browser shows (public URL, /demo file or blob:). */
export type EditorCover = { path: string; url: string };

/** An existing article, loaded for editing at /write/[id]. */
export type EditorPost = {
  id: string;
  slug: string;
  status: ArticleStatus;
  title: string;
  excerpt: string;
  body: string;
  tags: string[];
  cover: EditorCover | null;
  /** ISO time of the last saved change. */
  updatedAt: string;
};

/** One row of the author's "Your articles" list. */
export type PostListItem = { id: string; slug: string; title: string; status: ArticleStatus; updatedAt: string };
