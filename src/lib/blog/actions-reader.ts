"use server";
// Reader actions: like, bookmark, comment, reading progress, views, newsletter.
//
// Server Actions are public POST endpoints, so every action here (1) checks the caller with getUser() (the Auth server
// verifies the JWT; getSession() would only decode the cookie), (2) validates its input by hand, (3) never accepts a user
// id from the client: identity is the verified session, and (4) writes with the user's own session client, so RLS stays
// the real guard. Nothing here uses the service-role key.
//
// Counts (like_count, comment_count) and notifications are written by database triggers. This file never touches them.
// likes / bookmarks have no UPDATE grant, so they are insert (23505 = already there = success) and delete, never upsert.
//
// Next dispatches actions one at a time per client, so the like / bookmark actions are idempotent: the client says which
// state it wants (`on`), and the server ends in that state however many times the request arrives.
import { headers } from "next/headers";
import { NOT_CONFIGURED_MESSAGE } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { isUuid, toIso } from "./queries";
import {
  checkComment,
  checkEmail,
  checkProgress,
  type ActionFailure,
  type ActionResult,
  type ToggleResult,
} from "./reader-input";
import { revalidateComments } from "./revalidate";

type ServerClient = Awaited<ReturnType<typeof createClient>>;
type DbError = { code?: string; message: string };

const SAVE_FAILED = "Couldn't save that. Try again in a moment.";

const fail = (code: ActionFailure["code"], message: string): ActionFailure => ({ ok: false, code, message });
const isId = (value: unknown): value is string => typeof value === "string" && isUuid(value);

// ---------------------------------------------------------------------------------------------------------------
// Plumbing
// ---------------------------------------------------------------------------------------------------------------

// Never log message text or row data (it can carry comment text or an email); the label and error code are enough.
function logFailure(label: string, error: { code?: string; name?: string }) {
  console.error(`[reader] ${label} failed: code=${error.code ?? error.name ?? "none"}`);
}

// The write already succeeded by the time this runs, so a cache hiccup must not turn it into a reported failure
// (the reader would post the comment a second time). Worst case the page catches up at its next 5-minute refresh.
function refreshComments(postId: string) {
  try {
    revalidateComments(postId);
  } catch (error) {
    logFailure("revalidateComments", { name: error instanceof Error ? error.name : "unknown" });
  }
}

/** Turns anything an action throws (network drop, bad env) into a typed failure instead of an unhandled 500. */
async function guarded<T extends object>(label: string, run: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await run();
  } catch (error) {
    logFailure(label, { name: error instanceof Error ? error.name : "unknown" });
    return fail("failed", SAVE_FAILED);
  }
}

type Reader = { supabase: ServerClient; userId: string };

/** The signed-in reader behind this request, or the failure to hand straight back. `todo` completes "Sign in to ...". */
async function requireReader(todo: string): Promise<({ ok: true } & Reader) | ActionFailure> {
  if (!isSupabaseConfigured()) return fail("unconfigured", NOT_CONFIGURED_MESSAGE);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  const user = data.user;
  // Anonymous sessions are `authenticated` to Postgres but are not readers: treat them as guests.
  if (error || !user || user.is_anonymous) return fail("guest", `Sign in to ${todo}.`);
  return { ok: true, supabase, userId: user.id };
}

function fromDbError(label: string, error: DbError, refused: string): ActionFailure {
  logFailure(label, error);
  // 42501 = RLS or privilege refusal. PGRST3xx = the JWT is missing, expired or invalid.
  if (error.code === "42501") return fail("not_allowed", refused);
  if (error.code?.startsWith("PGRST3")) return fail("guest", "Your session ended. Sign in again, then retry.");
  return fail("failed", SAVE_FAILED);
}

// Best-effort throttle. State lives in this server instance's memory, so on serverless hosting each instance counts
// separately and a cold start resets it: it slows abuse, it is not a guarantee. The database has no rate limiting.
// The Map is hard-capped (MAX_KEYS): a flood of distinct keys cannot grow memory without bound. When it is full the
// oldest-inserted key is dropped (that key's counter restarts, which is fine for a best-effort throttle). Expired
// entries are swept at most once a minute, never on every call.
const hits = new Map<string, number[]>();
const MAX_KEYS = 5000;
const SWEEP_EVERY_MS = 60_000;
const LONGEST_WINDOW_MS = 60 * 60_000;
let lastSweep = 0;

function tooMany(bucket: string, who: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  if (now - lastSweep >= SWEEP_EVERY_MS) {
    lastSweep = now;
    for (const [key, times] of hits) if (now - (times[times.length - 1] ?? 0) > LONGEST_WINDOW_MS) hits.delete(key);
  }

  const id = `${bucket}\u0000${who}`;
  const recent = (hits.get(id) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(id, recent);
    return true;
  }
  recent.push(now);
  // Delete first so the key moves to the end of the Map's insertion order: the first key is then the least recently used.
  hits.delete(id);
  if (hits.size >= MAX_KEYS) {
    const oldest = hits.keys().next();
    if (!oldest.done) hits.delete(oldest.value);
  }
  hits.set(id, recent);
  return false;
}

const MAX_KEY_LENGTH = 64;

// Which header holds the real client address depends on the host. x-forwarded-for is a list where each proxy APPENDS
// the address it saw, so its left-most entry is whatever the client sent and must not be trusted (Vercel overwrites the
// header, but other hosts only append). Order: the platform's own header, then the RIGHT-most x-forwarded-for entry (the
// one our nearest proxy added). Behind several proxies the right-most entry is the inner proxy, so many clients can share
// a bucket: that makes the limit stricter, never bypassable. Without any header everyone shares one "unknown" bucket.
async function clientKey(): Promise<string> {
  const h = await headers();
  const platform = h.get("x-vercel-forwarded-for")?.trim() || h.get("x-real-ip")?.trim();
  const forwarded = h
    .get("x-forwarded-for")
    ?.split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .at(-1);
  return (platform || forwarded || "unknown").slice(0, MAX_KEY_LENGTH);
}

type MembershipOps = {
  exists: () => PromiseLike<{ data: boolean; error: DbError | null }>;
  add: () => PromiseLike<{ error: DbError | null }>;
  remove: () => PromiseLike<{ error: DbError | null }>;
};

/** Puts one (user, target) row in the wanted state. `want` omitted = flip whatever is there now. */
async function applyMembership(want: boolean | undefined, ops: MembershipOps): Promise<{ on: boolean } | { error: DbError }> {
  let target = want;
  if (target === undefined) {
    const found = await ops.exists();
    if (found.error) return { error: found.error };
    target = !found.data;
  }
  if (target) {
    const { error } = await ops.add();
    // 23505 = the row is already there (double tap, or a client that never loaded its state): the end state is "on".
    if (error && error.code !== "23505") return { error };
    return { on: true };
  }
  const { error } = await ops.remove();
  return error ? { error } : { on: false };
}

const validWant = (want: unknown): want is boolean | undefined => want === undefined || typeof want === "boolean";

// ---------------------------------------------------------------------------------------------------------------
// Likes + bookmarks
// ---------------------------------------------------------------------------------------------------------------

/** Like (`on: true`), unlike (`on: false`) or flip (`on` omitted) a post. Returns the final state and the fresh count. */
export async function toggleLike(postId: string, on?: boolean): Promise<ToggleResult> {
  return guarded<{ on: boolean; count: number | null }>("toggleLike", async () => {
    if (!isId(postId) || !validWant(on)) return fail("invalid", "That post can't be liked.");
    const gate = await requireReader("like posts");
    if (!gate.ok) return gate;
    const { supabase, userId } = gate;

    const outcome = await applyMembership(on, {
      exists: async () => {
        const { data, error } = await supabase.from("post_likes").select("post_id").eq("post_id", postId).eq("user_id", userId).maybeSingle();
        return { data: data !== null, error };
      },
      add: () => supabase.from("post_likes").insert({ post_id: postId, user_id: userId }),
      remove: () => supabase.from("post_likes").delete().eq("post_id", postId).eq("user_id", userId),
    });
    if ("error" in outcome) return fromDbError("toggleLike", outcome.error, "That post isn't open for likes.");

    // like_count is trigger-maintained and public: read it back so the UI shows the real number, not a guess.
    const { data } = await supabase.from("posts").select("like_count").eq("id", postId).maybeSingle();
    return { ok: true, on: outcome.on, count: data ? data.like_count : null };
  });
}

/** Like / unlike / flip a comment. Same contract as toggleLike. */
export async function toggleCommentLike(commentId: string, on?: boolean): Promise<ToggleResult> {
  return guarded<{ on: boolean; count: number | null }>("toggleCommentLike", async () => {
    if (!isId(commentId) || !validWant(on)) return fail("invalid", "That comment can't be liked.");
    const gate = await requireReader("like comments");
    if (!gate.ok) return gate;
    const { supabase, userId } = gate;

    const outcome = await applyMembership(on, {
      exists: async () => {
        const { data, error } = await supabase.from("comment_likes").select("comment_id").eq("comment_id", commentId).eq("user_id", userId).maybeSingle();
        return { data: data !== null, error };
      },
      add: () => supabase.from("comment_likes").insert({ comment_id: commentId, user_id: userId }),
      remove: () => supabase.from("comment_likes").delete().eq("comment_id", commentId).eq("user_id", userId),
    });
    if ("error" in outcome) return fromDbError("toggleCommentLike", outcome.error, "That comment isn't open for likes.");

    const { data } = await supabase.from("comments").select("like_count").eq("id", commentId).maybeSingle();
    return { ok: true, on: outcome.on, count: data ? data.like_count : null };
  });
}

/** Save (`on: true`), remove (`on: false`) or flip a bookmark. `count` is always null (bookmarks have no public count). */
export async function toggleBookmark(postId: string, on?: boolean): Promise<ToggleResult> {
  return guarded<{ on: boolean; count: number | null }>("toggleBookmark", async () => {
    if (!isId(postId) || !validWant(on)) return fail("invalid", "That post can't be bookmarked.");
    const gate = await requireReader("save posts");
    if (!gate.ok) return gate;
    const { supabase, userId } = gate;

    const outcome = await applyMembership(on, {
      exists: async () => {
        const { data, error } = await supabase.from("bookmarks").select("post_id").eq("post_id", postId).eq("user_id", userId).maybeSingle();
        return { data: data !== null, error };
      },
      add: () => supabase.from("bookmarks").insert({ post_id: postId, user_id: userId }),
      remove: () => supabase.from("bookmarks").delete().eq("post_id", postId).eq("user_id", userId),
    });
    if ("error" in outcome) return fromDbError("toggleBookmark", outcome.error, "That post isn't available to bookmark.");
    return { ok: true, on: outcome.on, count: null };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------------------------------------------

/** Posts a comment as the signed-in reader. The text is stored as typed (trimmed) and always rendered as text. */
export async function addComment(postId: string, text: string): Promise<ActionResult<{ comment: { id: string; createdAt: string } }>> {
  return guarded<{ comment: { id: string; createdAt: string } }>("addComment", async () => {
    if (!isId(postId)) return fail("invalid", "That post can't take comments.");
    const checked = checkComment(text);
    if (!checked.ok) return fail("invalid", checked.message);
    const gate = await requireReader("comment");
    if (!gate.ok) return gate;
    const { supabase, userId } = gate;
    if (tooMany("comment", userId, 10, 5 * 60_000)) {
      return fail("rate_limited", "You're posting fast. Wait a few minutes, then post again.");
    }

    const { data, error } = await supabase
      .from("comments")
      .insert({ post_id: postId, body: checked.value, user_id: userId })
      .select("id,created_at")
      .single();
    if (error) return fromDbError("addComment", error, "That post isn't open for comments.");

    // So the new comment is in the cached page for everyone, immediately (updateTag works only inside Server Actions).
    refreshComments(postId);
    return { ok: true, comment: { id: data.id, createdAt: toIso(data.created_at) } };
  });
}

/** Deletes a comment: its writer may, and so may the author (who can delete any). RLS is the real guard; non-authors are also scoped to their own rows here. */
export async function deleteComment(commentId: string): Promise<ActionResult> {
  return guarded<object>("deleteComment", async () => {
    if (!isId(commentId)) return fail("invalid", "That comment can't be deleted.");
    const gate = await requireReader("delete comments");
    if (!gate.ok) return gate;

    // Defence in depth: the same role lookup as the author actions (profiles.role), so the delete does not depend on the
    // RLS policy alone. Anyone who is not the author may only delete a row whose user_id is their own.
    const { data: profile, error: roleError } = await gate.supabase.from("profiles").select("role").eq("id", gate.userId).maybeSingle();
    if (roleError) return fromDbError("deleteComment role", roleError, "You can only delete your own comments.");

    let query = gate.supabase.from("comments").delete().eq("id", commentId);
    if (profile?.role !== "author") query = query.eq("user_id", gate.userId);

    // RLS filters instead of erroring: a row you may not delete simply is not returned, so an empty result means refused.
    const { data, error } = await query.select("post_id");
    if (error) return fromDbError("deleteComment", error, "You can only delete your own comments.");
    const postId = data[0]?.post_id;
    if (!postId) return fail("not_allowed", "That comment can't be deleted. It may already be gone, or it isn't yours.");

    refreshComments(postId);
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Reading progress + views
// ---------------------------------------------------------------------------------------------------------------

/**
 * Remembers how far the signed-in reader got in an article (0..100). A lower value than the stored one is ignored by a
 * database trigger, so out-of-order calls cannot move progress backwards. The client throttles these calls.
 */
export async function saveProgress(postId: string, pct: number): Promise<ActionResult> {
  return guarded<object>("saveProgress", async () => {
    const value = checkProgress(pct);
    if (!isId(postId) || value === null) return fail("invalid", "That reading position can't be saved.");
    const gate = await requireReader("keep your place");
    if (!gate.ok) return gate;
    if (value === 0) return { ok: true }; // nothing read yet: no row

    // reading_progress is the one table where upsert works (it has the UPDATE grant); only this table, only these columns.
    const { error } = await gate.supabase
      .from("reading_progress")
      .upsert({ post_id: postId, user_id: gate.userId, pct: value }, { onConflict: "user_id,post_id" });
    if (error) return fromDbError("saveProgress", error, "Reading progress is only saved for published articles.");
    return { ok: true };
  });
}

/** Counts one view of a published post (guests included). The client calls this once per post per browser session. */
export async function recordView(postId: string): Promise<ActionResult> {
  return guarded<object>("recordView", async () => {
    if (!isSupabaseConfigured()) return fail("unconfigured", NOT_CONFIGURED_MESSAGE);
    if (!isId(postId)) return fail("invalid", "That post can't be counted.");
    if (tooMany("view", await clientKey(), 60, 60_000)) return fail("rate_limited", "Too many views from this connection.");

    // Cookie-free anon client: a view needs no identity, and this skips the Auth round trip.
    const { error } = await createPublicClient().rpc("increment_post_views", { post_id: postId });
    if (error) {
      logFailure("recordView", error);
      return fail("failed", SAVE_FAILED);
    }
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Newsletter
// ---------------------------------------------------------------------------------------------------------------

/**
 * Adds an address to the newsletter through public.subscribe(). A duplicate returns the same `{ ok: true }` as a new
 * address, so nobody can use this to find out who is subscribed. The database links the row to the signed-in reader.
 */
export async function subscribe(email: string): Promise<ActionResult> {
  return guarded<object>("subscribe", async () => {
    if (!isSupabaseConfigured()) return fail("unconfigured", NOT_CONFIGURED_MESSAGE);
    const checked = checkEmail(email);
    if (!checked.ok) return fail("invalid", checked.message);
    if (tooMany("subscribe", await clientKey(), 5, 10 * 60_000)) {
      return fail("rate_limited", "Too many sign-ups from this connection. Wait a few minutes, then try again.");
    }

    // The user's session client (not the public one) so the RPC sees auth.uid() and can link the signed-in reader.
    const supabase = await createClient();
    const { error } = await supabase.rpc("subscribe", { p_email: checked.value });
    if (error) {
      logFailure("subscribe", error);
      // 22023 = the database's own format check disagreed with ours.
      if (error.code === "22023") return fail("invalid", "Enter a valid email address, like name@example.com.");
      return fail("failed", "Couldn't sign you up right now. Try again in a moment.");
    }
    return { ok: true };
  });
}
