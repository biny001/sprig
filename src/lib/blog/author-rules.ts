// Pure author-side rules: limits, slug / reading-time helpers and hand-written validators for articles, notes and image
// paths. No imports, no React, no I/O: the server actions (actions-author.ts), the editor and the composer all share
// these exact rules, and a plain node script can import this file to test them.
//
// Keep the numbers in step with the database (supabase/migrations/20261121000100_schema.sql). They are deliberately a
// little stricter than the constraints (title 140 vs 200, excerpt 280 vs 400): the database is the backstop, these
// are the product rules.

// ---------------------------------------------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------------------------------------------

export type ArticleStatus = "draft" | "published";

/** Outcome of a validator: the cleaned value, or a plain message (and the field it belongs to). */
export type Check<T> = { ok: true; value: T } | { ok: false; error: string; field?: string };

/** What every author Server Action resolves with on failure. `field` names the input the message is about. */
export type ActionError = { ok: false; error: string; field?: string };
export type ActionResult<T extends object = object> = ({ ok: true } & T) | ActionError;

/** What the editor sends to createArticle / updateArticle. Server Actions are public POST endpoints: it is re-validated. */
export type ArticleInput = {
  title: string;
  excerpt: string;
  body: string;
  /** Topic slugs. */
  tags: string[];
  /** Storage path ('2026/<uuid>.webp') or a sample photo ('demo/cafe-table.jpg'). Never a URL. */
  cover: string | null;
  /** Omit on update to keep the current status. */
  status?: ArticleStatus;
};

export type ArticleFields = {
  title: string;
  excerpt: string | null;
  body: string;
  tags: string[];
  cover: string | null;
  status: ArticleStatus | undefined;
  readingMinutes: number;
};

export type NoteInput = { text: string; /** Storage path of an uploaded image. */ image?: string | null };

// ---------------------------------------------------------------------------------------------------------------
// Limits
// ---------------------------------------------------------------------------------------------------------------

export const TITLE_MAX = 140;
export const EXCERPT_MAX = 280;
export const BODY_MAX = 100_000;
export const NOTE_MAX = 280;
export const MAX_TAGS = 3;
export const WORDS_PER_MINUTE = 200;
/** The slug is capped here so a "-2", "-3"… suffix always fits in the column's 120 characters. */
export const SLUG_BASE_MAX = 80;

export const COVER_BUCKET = "covers";
export const COVER_MAX_BYTES = 5 * 1024 * 1024;
/** Mime type -> file extension, exactly what the `covers` bucket accepts (SVG is excluded on purpose). */
export const COVER_TYPES: Readonly<Record<string, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
};
export const COVER_ACCEPT = Object.keys(COVER_TYPES).join(",");

export const BODY_REQUIRED_MESSAGE = "Add some text before publishing.";

// ---------------------------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------------------------

const fail = (error: string, field?: string): { ok: false; error: string; field?: string } =>
  field ? { ok: false, error, field } : { ok: false, error };

const ok = <T>(value: T): { ok: true; value: T } => ({ ok: true, value });

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isTopicSlug = (value: string) => value.length <= 40 && SLUG_RE.test(value);
export const isPostId = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Characters Postgres text cannot store (NUL) or that only break layout: removed from single-line fields. */
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/g;

/** One-line text: control characters become spaces, runs of whitespace collapse, ends are trimmed. */
const oneLine = (value: string) => value.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();

/** Multi-line text: CRLF -> LF, NUL and other control characters (except tab / newline) dropped. */
// eslint-disable-next-line no-control-regex
const multiLine = (value: string) => value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");

// ---------------------------------------------------------------------------------------------------------------
// Slugs
// ---------------------------------------------------------------------------------------------------------------

const LATIN_EXTRAS: Readonly<Record<string, string>> = { ß: "ss", æ: "ae", œ: "oe", ø: "o", đ: "d", ð: "d", ł: "l", þ: "th" };

/**
 * "Why I Stopped Optimising, Finally!" -> "why-i-stopped-optimising-finally". ASCII kebab case that satisfies the
 * posts_slug_format check. A title with nothing usable in it (all emoji, another script) becomes "article".
 */
export function slugify(title: string, max: number = SLUG_BASE_MAX): string {
  const kebab = title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[ßæœøđðłþ]/g, (c) => LATIN_EXTRAS[c] ?? "")
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const cut = kebab.slice(0, max).replace(/-+$/, "");
  return cut || "article";
}

/** `base`, or `base-2`, `base-3`… : the first one not in `taken`. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n += 1) {
    const candidate = `${base}-${n}`;
    if (!used.has(candidate)) return candidate;
  }
}

/** True when `slug` is `base` or `base-<number>` (what uniqueSlug produces): "the same title, maybe deduplicated". */
export function slugHasBase(slug: string, base: string): boolean {
  if (slug === base) return true;
  return slug.startsWith(`${base}-`) && /^\d+$/.test(slug.slice(base.length + 1));
}

// ---------------------------------------------------------------------------------------------------------------
// Words and reading time
// ---------------------------------------------------------------------------------------------------------------

/** Words in a markdown string (markup characters ignored). Same counting the editor has always shown. */
export function countWords(markdown: string): number {
  const text = markdown.replace(/[#>*`_[\]()]/g, " ").trim();
  return text ? text.split(/\s+/).length : 0;
}

/** Minutes at 200 words a minute, at least 1 (the column's minimum), at most 600 (its maximum). */
export const readingMinutesForWords = (words: number): number =>
  Math.min(600, Math.max(1, Math.round(words / WORDS_PER_MINUTE)));

/** Reading time of a markdown body: what the server stores in posts.reading_minutes. */
export const readingMinutesFor = (markdown: string): number => readingMinutesForWords(countWords(markdown));

// ---------------------------------------------------------------------------------------------------------------
// Image paths and files
// ---------------------------------------------------------------------------------------------------------------

// '<yyyy>/<uuid>.<ext>': what uploadCover() produces. Matches the posts_cover_path_check / posts_image_path_check regex.
const UPLOADED_PATH_RE = /^\d{4}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp|avif)$/;
// 'demo/<name>.jpg': a sample photo shipped in /public/demo. The read layer maps it to '/demo/<name>.jpg'. The database
// check does not allow a leading '/', which is why the slash is dropped when storing.
const DEMO_PATH_RE = /^demo\/[a-z0-9][a-z0-9-]{0,60}\.(?:jpg|jpeg|png|webp|avif)$/;

export const isUploadedMediaPath = (value: string) => UPLOADED_PATH_RE.test(value);
export const isDemoMediaPath = (value: string) => DEMO_PATH_RE.test(value);

/** '/demo/cafe-table.jpg' -> 'demo/cafe-table.jpg' (what is stored); anything else is returned unchanged. */
export const toStoredMediaPath = (pathOrUrl: string) => (pathOrUrl.startsWith("/demo/") ? pathOrUrl.slice(1) : pathOrUrl);

export const coverObjectPath = (year: number, uuid: string, ext: string) => `${year}/${uuid.toLowerCase()}.${ext}`;

const formatMb = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

/** Client-side gate for a picked file. The bucket enforces the same limits again (size + mime types). */
export function validateImageFile(file: { type: string; size: number }): Check<{ ext: string }> {
  const ext = COVER_TYPES[file.type];
  if (!ext) return fail("Use a JPEG, PNG, WebP or AVIF image.", "cover");
  if (file.size <= 0) return fail("That file is empty.", "cover");
  if (file.size > COVER_MAX_BYTES) {
    return fail(`That image is ${formatMb(file.size)}. The limit is ${formatMb(COVER_MAX_BYTES)}.`, "cover");
  }
  return ok({ ext });
}

/** A cover / note image path from the client: null (none), an uploaded object path or (articles only) a sample photo. */
export function validateMediaPath(raw: unknown, opts: { allowDemo: boolean; field: string }): Check<string | null> {
  if (raw === undefined || raw === null || raw === "") return ok(null);
  if (typeof raw !== "string") return fail("That image isn't valid. Upload it again.", opts.field);
  if (isUploadedMediaPath(raw) || (opts.allowDemo && isDemoMediaPath(raw))) return ok(raw);
  return fail("That image isn't valid. Upload it again.", opts.field);
}

// ---------------------------------------------------------------------------------------------------------------
// Article fields
// ---------------------------------------------------------------------------------------------------------------

export function validateTitle(raw: unknown): Check<string> {
  if (typeof raw !== "string") return fail("Add a title.", "title");
  const title = oneLine(raw);
  if (!title) return fail("Add a title.", "title");
  if (title.length > TITLE_MAX) return fail(`Keep the title to ${TITLE_MAX} characters or fewer.`, "title");
  return ok(title);
}

/** Empty becomes null. */
export function validateExcerpt(raw: unknown): Check<string | null> {
  if (raw === undefined || raw === null) return ok(null);
  if (typeof raw !== "string") return fail("The excerpt isn't valid.", "excerpt");
  const excerpt = oneLine(raw);
  if (excerpt.length > EXCERPT_MAX) return fail(`Keep the excerpt to ${EXCERPT_MAX} characters or fewer.`, "excerpt");
  return ok(excerpt || null);
}

/**
 * Markdown stays text (it is rendered by our own parser, never injected as HTML). May be empty here: a draft can be
 * saved with only a title, and publishing checks `BODY_REQUIRED_MESSAGE` separately.
 */
export function validateBody(raw: unknown): Check<string> {
  if (raw === undefined || raw === null) return ok("");
  if (typeof raw !== "string") return fail("The text isn't valid.", "body");
  // Leading blank lines and trailing space go; the first line's own indentation (an indented code block) stays.
  const body = multiLine(raw).replace(/^(?:[ \t]*\n)+/, "").trimEnd();
  if (body.length > BODY_MAX) return fail(`The text is too long (${BODY_MAX.toLocaleString("en-US")} characters at most).`, "body");
  return ok(body);
}

/** Shape check only (slug format, count, duplicates). Whether each topic exists is the server's database lookup. */
export function validateTags(raw: unknown): Check<string[]> {
  if (raw === undefined || raw === null) return ok([]);
  if (!Array.isArray(raw)) return fail("The topics aren't valid.", "tags");
  const tags: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string" || !isTopicSlug(item)) return fail("One of the topics isn't valid.", "tags");
    if (!tags.includes(item)) tags.push(item);
  }
  if (tags.length > MAX_TAGS) return fail(`Pick up to ${MAX_TAGS} topics.`, "tags");
  return ok(tags);
}

export function validateStatus(raw: unknown): Check<ArticleStatus | undefined> {
  if (raw === undefined) return ok(undefined);
  if (raw === "draft" || raw === "published") return ok(raw);
  return fail("The status isn't valid.", "status");
}

/** The whole article payload. Stops at the first problem so the author fixes one thing at a time. */
export function parseArticleInput(raw: unknown): Check<ArticleFields> {
  if (!isRecord(raw)) return fail("Something went wrong with the form. Reload the page and try again.");
  const title = validateTitle(raw.title);
  if (!title.ok) return title;
  const excerpt = validateExcerpt(raw.excerpt);
  if (!excerpt.ok) return excerpt;
  const body = validateBody(raw.body);
  if (!body.ok) return body;
  const tags = validateTags(raw.tags);
  if (!tags.ok) return tags;
  const cover = validateMediaPath(raw.cover, { allowDemo: true, field: "cover" });
  if (!cover.ok) return cover;
  const status = validateStatus(raw.status);
  if (!status.ok) return status;
  return ok({
    title: title.value,
    excerpt: excerpt.value,
    body: body.value,
    tags: tags.value,
    cover: cover.value,
    status: status.value,
    readingMinutes: readingMinutesFor(body.value),
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------------------------------------------

export function validateNoteText(raw: unknown): Check<string> {
  if (typeof raw !== "string") return fail("Write something first.", "text");
  const text = multiLine(raw).trim();
  if (!text) return fail("Write something first.", "text");
  if (text.length > NOTE_MAX) return fail(`Keep notes to ${NOTE_MAX} characters or fewer.`, "text");
  return ok(text);
}

export function parseNoteInput(raw: unknown): Check<{ text: string; image: string | null }> {
  if (!isRecord(raw)) return fail("Something went wrong with the form. Reload the page and try again.");
  const text = validateNoteText(raw.text);
  if (!text.ok) return text;
  const image = validateMediaPath(raw.image, { allowDemo: false, field: "image" });
  if (!image.ok) return image;
  return ok({ text: text.value, image: image.value });
}
