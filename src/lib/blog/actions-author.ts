"use server";
// Author-side Server Actions: articles (create / update / publish / unpublish / delete) and notes (create / update / delete).
//
// Server Actions are public POST endpoints, so each one, before anything else:
//   1. verifies the caller with the server client's getUser() (an Auth-server round trip, so a revoked session is
//      noticed; getClaims() only checks the JWT signature and would not be),
//   2. loads profiles.role and requires 'author',
//   3. hand-validates every input (author-rules.ts). Types on the arguments are documentation, not enforcement.
// RLS is the real guard (posts / post_tags / storage.objects writes are author-only); the checks above are defence in
// depth and give plain error messages. Everything runs as the signed-in user: no service-role key anywhere.
//
// Every action resolves with { ok: true, ... } or { ok: false, error, field? }. Expected failures never throw.
import { refresh, revalidatePath } from "next/cache";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Database } from "@/lib/supabase/db-types";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import {
  BODY_REQUIRED_MESSAGE,
  COVER_BUCKET,
  isPostId,
  isUploadedMediaPath,
  parseArticleInput,
  parseNoteInput,
  slugHasBase,
  slugify,
  uniqueSlug,
  validateNoteText,
  type ActionError,
  type ActionResult,
  type ArticleStatus,
} from "./author-rules";
import { resolveMediaUrl } from "./queries";
import { revalidatePosts } from "./revalidate";

type Supabase = Awaited<ReturnType<typeof createClient>>;
type PostUpdate = Database["public"]["Tables"]["posts"]["Update"];
type DbError = { code?: string; message: string };

export type SavedArticle = { id: string; slug: string; status: ArticleStatus; updatedAt: string };
export type SavedNote = { id: string; text: string; image: string | null; publishedAt: string };

// ---------------------------------------------------------------------------------------------------------------
// Shared plumbing
// ---------------------------------------------------------------------------------------------------------------

const fail = (error: string, field?: string): ActionError => (field ? { ok: false, error, field } : { ok: false, error });

const NOT_CONFIGURED = "Publishing needs a connected Supabase project. Nothing was saved.";
const NOT_FOUND = "That post doesn't exist any more.";
const SAVE_FAILED = "Couldn't save your changes. Try again in a moment.";

/** Plain message for a database error. Logs the code and message (never the post's content). */
function dbFailure(what: string, error: DbError): ActionError {
  console.error(`[author] ${what} failed: code=${error.code ?? "none"} message=${error.message}`);
  switch (error.code) {
    case "42501":
      return fail("You don't have permission to do that. Sign in as the author and try again.");
    case "23514":
      return fail("One of the values isn't allowed. Check the title, excerpt and text lengths.");
    case "23503":
      return fail("A topic on this post no longer exists. Reload and pick the topics again.", "tags");
    case "PGRST116":
      return fail(NOT_FOUND);
    default:
      return fail(SAVE_FAILED);
  }
}

const isSlugConflict = (error: DbError) => error.code === "23505" && error.message.includes("posts_slug_key");

type AuthorSession = { supabase: Supabase; userId: string };

/** getUser() (verified by the Auth server) + profiles.role = 'author'. Every action starts here. */
async function requireAuthor(): Promise<{ ok: true; value: AuthorSession } | ActionError> {
  if (!isSupabaseConfigured()) return fail(NOT_CONFIGURED);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return fail("Your session has expired. Sign in again to continue.");

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();
    if (profileError) {
      console.error(`[author] role lookup failed: code=${profileError.code ?? "none"} message=${profileError.message}`);
      return fail("Couldn't verify your account. Try again in a moment.");
    }
    if (profile?.role !== "author") return fail("Only the author can do that.");
    return { ok: true, value: { supabase, userId: data.user.id } };
  } catch (error) {
    console.error("[author] auth check threw", error instanceof Error ? error.message : "unknown");
    return fail("Couldn't verify your account. Try again in a moment.");
  }
}

/**
 * Revalidation after a successful write. A change the public can see (a post is or was published) expires the posts tag
 * (updateTag: the author's own re-render waits for fresh data) and the post's URL. A draft-only change just refreshes the
 * current route, so the author's lists update without regenerating public pages. Never throws: the write already
 * happened and must not be reported as failed.
 */
function afterWrite(opts: { public: boolean; slugs?: (string | null | undefined)[]; paths?: string[] }): void {
  try {
    if (opts.public) {
      revalidatePosts();
      for (const slug of new Set(opts.slugs ?? [])) if (slug) revalidatePath(`/p/${slug}`);
      for (const path of opts.paths ?? []) revalidatePath(path);
    } else {
      refresh();
    }
  } catch (error) {
    console.error("[author] revalidation failed", error instanceof Error ? error.message : "unknown");
  }
}

/** Every given topic slug must exist. */
async function checkTopics(supabase: Supabase, tags: string[]): Promise<ActionError | null> {
  if (tags.length === 0) return null;
  const { data, error } = await supabase.from("topics").select("slug").in("slug", tags);
  if (error) return dbFailure("topics lookup", error);
  const known = new Set((data ?? []).map((row) => row.slug));
  const missing = tags.find((tag) => !known.has(tag));
  return missing ? fail(`The topic "${missing}" doesn't exist.`, "tags") : null;
}

/** First unused slug for a title: `base`, `base-2`, `base-3`… (`excludeId`: the post being renamed, which may keep its own). */
async function freeSlug(supabase: Supabase, title: string, excludeId?: string): Promise<{ ok: true; value: string } | ActionError> {
  const base = slugify(title);
  // `base` only contains [a-z0-9-], so it is safe inside a PostgREST filter string.
  let query = supabase.from("posts").select("slug").or(`slug.eq.${base},slug.like.${base}-%`);
  if (excludeId) query = query.neq("id", excludeId);
  const { data, error } = await query;
  if (error) return dbFailure("slug lookup", error);
  const taken = (data ?? []).flatMap((row) => (row.slug ? [row.slug] : []));
  return { ok: true, value: uniqueSlug(base, taken) };
}

/**
 * Best effort: delete an uploaded object from the covers bucket once no post references it. Only touches paths in the
 * upload format (never sample photos or anything hand-crafted). Never throws and never blocks the caller.
 */
async function removeObjectIfUnused(supabase: Supabase, path: string | null | undefined): Promise<void> {
  if (!path || !isUploadedMediaPath(path)) return;
  try {
    const [asCover, asImage] = await Promise.all([
      supabase.from("posts").select("id").eq("cover_path", path).limit(1),
      supabase.from("posts").select("id").eq("image_path", path).limit(1),
    ]);
    // On a failed lookup keep the file: an orphan is cheap, a broken cover is not.
    if (asCover.error || asImage.error) return;
    if ((asCover.data?.length ?? 0) > 0 || (asImage.data?.length ?? 0) > 0) return;
    const { error } = await supabase.storage.from(COVER_BUCKET).remove([path]);
    if (error) console.error(`[author] storage cleanup failed: ${error.message}`);
  } catch (error) {
    console.error("[author] storage cleanup threw", error instanceof Error ? error.message : "unknown");
  }
}

/** Replaces the tag rows of a post with `tags`. Adds first, then removes, so a failure leaves a superset, never nothing. */
async function syncTags(supabase: Supabase, postId: string, tags: string[]): Promise<ActionError | null> {
  const { data, error } = await supabase.from("post_tags").select("topic_slug").eq("post_id", postId);
  if (error) return dbFailure("tags read", error);
  const current = (data ?? []).map((row) => row.topic_slug);
  const toAdd = tags.filter((tag) => !current.includes(tag));
  const toRemove = current.filter((tag) => !tags.includes(tag));

  if (toAdd.length > 0) {
    const { error: addError } = await supabase.from("post_tags").insert(toAdd.map((topic_slug) => ({ post_id: postId, topic_slug })));
    if (addError) return dbFailure("tags insert", addError);
  }
  if (toRemove.length > 0) {
    const { error: removeError } = await supabase.from("post_tags").delete().eq("post_id", postId).in("topic_slug", toRemove);
    if (removeError) return dbFailure("tags delete", removeError);
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------
// Articles
// ---------------------------------------------------------------------------------------------------------------

/** Creates an article (a draft unless `input.status` is 'published'). */
export async function createArticle(input: unknown): Promise<ActionResult<SavedArticle>> {
  const auth = await requireAuthor();
  if (!auth.ok) return auth;
  const { supabase } = auth.value;

  const parsed = parseArticleInput(input);
  if (!parsed.ok) return parsed;
  const fields = parsed.value;
  const status: ArticleStatus = fields.status ?? "draft";
  if (status === "published" && !fields.body) return fail(BODY_REQUIRED_MESSAGE, "body");

  const topics = await checkTopics(supabase, fields.tags);
  if (topics) return topics;

  // Two quick saves of the same title can race for one slug: the unique index decides, we look again and retry.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const slug = await freeSlug(supabase, fields.title);
    if (!slug.ok) return slug;

    const { data, error } = await supabase
      .from("posts")
      .insert({
        kind: "article",
        slug: slug.value,
        title: fields.title,
        excerpt: fields.excerpt,
        body: fields.body,
        cover_path: fields.cover,
        reading_minutes: fields.readingMinutes,
        status,
      })
      .select("id,slug,status,updated_at")
      .single();
    if (error) {
      if (isSlugConflict(error)) continue;
      return dbFailure("createArticle", error);
    }

    const tagFailure = await syncTags(supabase, data.id, fields.tags);
    if (tagFailure) {
      // Do not leave a tag-less half-created article behind.
      await supabase.from("posts").delete().eq("id", data.id);
      return tagFailure;
    }

    afterWrite({ public: status === "published", slugs: [data.slug] });
    return { ok: true, id: data.id, slug: data.slug ?? slug.value, status, updatedAt: data.updated_at };
  }
  return fail("Couldn't find a free link for this title. Try a slightly different title.", "title");
}

/** Saves an article's fields. `input.status` omitted keeps the current status; 'published' publishes, 'draft' unpublishes. */
export async function updateArticle(id: string, input: unknown): Promise<ActionResult<SavedArticle>> {
  const auth = await requireAuthor();
  if (!auth.ok) return auth;
  const { supabase } = auth.value;
  if (!isPostId(id)) return fail(NOT_FOUND);

  const parsed = parseArticleInput(input);
  if (!parsed.ok) return parsed;
  const fields = parsed.value;

  const { data: row, error: readError } = await supabase
    .from("posts")
    .select("id,slug,status,published_at,cover_path")
    .eq("id", id)
    .eq("kind", "article")
    .maybeSingle();
  if (readError) return dbFailure("updateArticle read", readError);
  if (!row) return fail(NOT_FOUND);

  const status: ArticleStatus = fields.status ?? row.status;
  if (status === "published" && !fields.body) return fail(BODY_REQUIRED_MESSAGE, "body");

  const topics = await checkTopics(supabase, fields.tags);
  if (topics) return topics;

  // The address of a post that has been public never changes. Until then it follows the title.
  const base = slugify(fields.title);
  const renames = row.published_at === null && (row.slug === null || !slugHasBase(row.slug, base));

  for (let attempt = 0; attempt < 3; attempt += 1) {
    let slug = row.slug;
    if (renames || slug === null) {
      const free = await freeSlug(supabase, fields.title, id);
      if (!free.ok) return free;
      slug = free.value;
    }

    const patch: PostUpdate = {
      slug,
      title: fields.title,
      excerpt: fields.excerpt,
      body: fields.body,
      cover_path: fields.cover,
      reading_minutes: fields.readingMinutes,
      ...(fields.status ? { status: fields.status } : {}),
    };
    const { data, error } = await supabase.from("posts").update(patch).eq("id", id).eq("kind", "article").select("id,slug,status,updated_at").single();
    if (error) {
      if (isSlugConflict(error)) continue;
      return dbFailure("updateArticle", error);
    }

    // The post row is already written at this point, so the cache is refreshed and the old cover cleaned up even when the
    // tags failed; the tag failure is still what the author is told.
    const tagFailure = await syncTags(supabase, id, fields.tags);

    if (row.cover_path !== fields.cover) await removeObjectIfUnused(supabase, row.cover_path);

    const wasPublic = row.status === "published";
    afterWrite({ public: wasPublic || status === "published", slugs: [row.slug, data.slug] });
    if (tagFailure) return tagFailure;
    return { ok: true, id: data.id, slug: data.slug ?? slug ?? "", status: data.status, updatedAt: data.updated_at };
  }
  return fail("Couldn't find a free link for this title. Try a slightly different title.", "title");
}

async function setArticleStatus(id: string, status: ArticleStatus): Promise<ActionResult<SavedArticle>> {
  const auth = await requireAuthor();
  if (!auth.ok) return auth;
  const { supabase } = auth.value;
  if (!isPostId(id)) return fail(NOT_FOUND);

  const { data: row, error: readError } = await supabase
    .from("posts")
    .select("id,slug,status,body,updated_at")
    .eq("id", id)
    .eq("kind", "article")
    .maybeSingle();
  if (readError) return dbFailure("setArticleStatus read", readError);
  if (!row?.slug) return fail(NOT_FOUND);
  if (row.status === status) return { ok: true, id: row.id, slug: row.slug, status, updatedAt: row.updated_at };
  if (status === "published" && !row.body.trim()) return fail(BODY_REQUIRED_MESSAGE, "body");

  const { data, error } = await supabase.from("posts").update({ status }).eq("id", id).eq("kind", "article").select("id,slug,status,updated_at").single();
  if (error) return dbFailure("setArticleStatus", error);

  afterWrite({ public: true, slugs: [row.slug] });
  return { ok: true, id: data.id, slug: data.slug ?? row.slug, status: data.status, updatedAt: data.updated_at };
}

/** Publishes a saved article (a draft, or one that was unpublished). Keeps its original publish date and address. */
export async function publishArticle(id: string): Promise<ActionResult<SavedArticle>> {
  return setArticleStatus(id, "published");
}

/** Takes an article off the public site, back to a draft. Comments, likes and the address are kept. */
export async function unpublishArticle(id: string): Promise<ActionResult<SavedArticle>> {
  return setArticleStatus(id, "draft");
}

/** Permanently deletes an article (its tags, comments, likes and bookmarks cascade) and, best effort, its cover file. */
export async function deleteArticle(id: string): Promise<ActionResult> {
  const auth = await requireAuthor();
  if (!auth.ok) return auth;
  const { supabase } = auth.value;
  if (!isPostId(id)) return fail(NOT_FOUND);

  const { data: row, error: readError } = await supabase
    .from("posts")
    .select("id,slug,status,cover_path")
    .eq("id", id)
    .eq("kind", "article")
    .maybeSingle();
  if (readError) return dbFailure("deleteArticle read", readError);
  if (!row) return fail(NOT_FOUND);

  const { data: deleted, error } = await supabase.from("posts").delete().eq("id", id).eq("kind", "article").select("id");
  if (error) return dbFailure("deleteArticle", error);
  if (!deleted || deleted.length === 0) return fail(NOT_FOUND);

  await removeObjectIfUnused(supabase, row.cover_path);
  afterWrite({ public: row.status === "published", slugs: [row.slug] });
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------------------------
// Notes (published straight away: a note has no draft step)
// ---------------------------------------------------------------------------------------------------------------

/** Posts a note. `image` is the storage path of an image the browser already uploaded to the covers bucket. */
export async function createNote(input: unknown): Promise<ActionResult<SavedNote>> {
  const auth = await requireAuthor();
  if (!auth.ok) return auth;
  const { supabase } = auth.value;

  const parsed = parseNoteInput(input);
  if (!parsed.ok) return parsed;
  const { text, image } = parsed.value;

  const { data, error } = await supabase
    .from("posts")
    .insert({ kind: "note", body: text, image_path: image, status: "published" })
    .select("id,body,image_path,published_at")
    .single();
  if (error) return dbFailure("createNote", error);

  afterWrite({ public: true });
  return {
    ok: true,
    id: data.id,
    text: data.body,
    image: data.image_path ? resolveMediaUrl(createPublicClient(), data.image_path) : null,
    publishedAt: data.published_at ?? new Date().toISOString(),
  };
}

/**
 * Edits a note's text. The image stays unless `removeImage` is true (then it is dropped and, best effort, its file is
 * deleted). Replacing an image is not supported: delete the note and post it again. The note keeps its date, likes and
 * comments.
 */
export async function updateNote(id: string, input: unknown): Promise<ActionResult<SavedNote>> {
  const auth = await requireAuthor();
  if (!auth.ok) return auth;
  const { supabase } = auth.value;
  if (!isPostId(id)) return fail(NOT_FOUND);

  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    return fail("Something went wrong with the form. Reload the page and try again.");
  }
  const raw = input as Record<string, unknown>;
  const text = validateNoteText(raw.text);
  if (!text.ok) return text;
  if (raw.removeImage !== undefined && typeof raw.removeImage !== "boolean") {
    return fail("Something went wrong with the form. Reload the page and try again.");
  }
  const removeImage = raw.removeImage === true;

  const { data: row, error: readError } = await supabase.from("posts").select("id,image_path").eq("id", id).eq("kind", "note").maybeSingle();
  if (readError) return dbFailure("updateNote read", readError);
  if (!row) return fail(NOT_FOUND);

  const patch: PostUpdate = { body: text.value, ...(removeImage ? { image_path: null } : {}) };
  const { data, error } = await supabase
    .from("posts")
    .update(patch)
    .eq("id", id)
    .eq("kind", "note")
    .select("id,body,image_path,published_at")
    .single();
  if (error) return dbFailure("updateNote", error);

  if (removeImage) await removeObjectIfUnused(supabase, row.image_path);
  afterWrite({ public: true, paths: [`/n/${id}`] });
  return {
    ok: true,
    id: data.id,
    text: data.body,
    image: data.image_path ? resolveMediaUrl(createPublicClient(), data.image_path) : null,
    publishedAt: data.published_at ?? new Date().toISOString(),
  };
}

/** Permanently deletes a note and, best effort, its image file. */
export async function deleteNote(id: string): Promise<ActionResult> {
  const auth = await requireAuthor();
  if (!auth.ok) return auth;
  const { supabase } = auth.value;
  if (!isPostId(id)) return fail(NOT_FOUND);

  const { data: row, error: readError } = await supabase.from("posts").select("id,image_path").eq("id", id).eq("kind", "note").maybeSingle();
  if (readError) return dbFailure("deleteNote read", readError);
  if (!row) return fail(NOT_FOUND);

  const { data: deleted, error } = await supabase.from("posts").delete().eq("id", id).eq("kind", "note").select("id");
  if (error) return dbFailure("deleteNote", error);
  if (!deleted || deleted.length === 0) return fail(NOT_FOUND);

  await removeObjectIfUnused(supabase, row.image_path);
  afterWrite({ public: true, paths: [`/n/${id}`] });
  return { ok: true };
}
