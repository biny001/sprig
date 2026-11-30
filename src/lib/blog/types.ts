// Sprig domain types. Shapes mirror the planned Supabase tables (Phase 2) — keep field names stable.

/** The one person who writes on this blog. */
export type Author = {
  handle: string;
  name: string;
  initial: string;
  bio: string;
  /** Longer About-page text, markdown paragraphs. */
  about: string[];
  location?: string;
  joinedAt: string; // ISO
  links: { label: string; href: string }[];
};

export type PostKind = "article" | "note";

type PostBase = {
  id: string;
  kind: PostKind;
  publishedAt: string; // ISO
  tags: string[]; // tag slugs, see `topics`
  likes: number;
  comments: number;
  views: number;
};

/** Long-form post written in /write. Has a cover, title and markdown body. */
export type Article = PostBase & {
  kind: "article";
  slug: string;
  title: string;
  excerpt: string;
  cover: string; // public path
  /** Markdown paragraphs (supports **bold**, *italic*, `code`, > quote, ## heading). */
  body: string[];
  readingMinutes: number;
  series?: string;
};

/** Short post from the feed composer (author only). Optional image. */
export type Note = PostBase & {
  kind: "note";
  text: string; // max 280 chars
  image?: string;
};

export type Post = Article | Note;

export type Topic = { slug: string; label: string; description: string };

/** A signed-in reader (everyone except the author): comment authors, notification actors. */
export type Reader = {
  handle: string;
  name: string;
  initial: string;
};

export type Comment = {
  id: string;
  postId: string;
  reader: Reader;
  /** The commenter's account has role = 'author' (read from profiles.role, never inferred from a display name). Absent = not the author. */
  isAuthor?: boolean;
  text: string;
  createdAt: string; // ISO
  likes: number;
};
