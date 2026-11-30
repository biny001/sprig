"use client";
// Viewer-owned state behind the hooks the UI already uses: likes, bookmarks, reading progress (and comment likes).
//
// Supabase configured -> Postgres is the source of truth. The viewer's own rows are read once per sign-in with the
// browser client (RLS returns only their rows), every toggle is optimistic and goes through the server actions in
// ./actions-reader, and a failed action rolls the UI back and shows a toast. Public pages stay static: nothing here
// runs on the server.
// Supabase NOT configured -> localStorage, exactly as before (preview mode), so the live site keeps working until the
// env vars are set.
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { toast } from "@/components/shell/toast";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useViewer } from "@/lib/viewer-context";
import { saveProgress, toggleBookmark, toggleCommentLike, toggleLike } from "./actions-reader";
import { checkProgress, type ToggleResult } from "./reader-input";

type Store = Record<string, number>; // id -> value (1 = on for sets, 0..100 for progress, a count for the *Counts stores)
type Name =
  | "bookmarks"
  | "likes"
  | "likesConfirmed"
  | "likeCounts"
  | "commentLikes"
  | "commentLikesConfirmed"
  | "commentLikeCounts"
  | "progress";

// Only these three survive a reload in preview mode (the old behaviour). Everything else is in memory.
const PREVIEW_KEY: Partial<Record<Name, string>> = {
  bookmarks: "sprig:bookmarks",
  likes: "sprig:likes",
  progress: "sprig:progress",
};

const NETWORK_FAILURE = "Couldn't reach the server. Check your connection, then try again.";

let remoteMode: boolean | undefined;
/** True once Supabase env vars are set (inlined at build time, so server and client always agree). */
function isRemote(): boolean {
  if (remoteMode === undefined) {
    try {
      remoteMode = isSupabaseConfigured();
    } catch {
      remoteMode = false; // half-configured: viewer-context already surfaces that error, don't crash a hook on top of it
    }
  }
  return remoteMode;
}

// ---------------------------------------------------------------------------------------------------------------
// Tiny external store (same shape as before: one object per store, replaced on every write)
// ---------------------------------------------------------------------------------------------------------------

const listeners = new Set<() => void>();
const memory = new Map<Name, Store>();
const EMPTY: Store = {};
const emit = () => listeners.forEach((l) => l());

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function parseStore(raw: string | null): Store {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const out: Store = {};
    for (const [id, value] of Object.entries(parsed)) if (typeof value === "number") out[id] = value;
    return out;
  } catch {
    return {};
  }
}

function read(name: Name): Store {
  const hit = memory.get(name);
  if (hit) return hit;
  let value: Store = {};
  const key = PREVIEW_KEY[name];
  if (key && !isRemote()) {
    try {
      value = parseStore(localStorage.getItem(key));
    } catch {}
  }
  memory.set(name, value);
  return value;
}

function write(name: Name, next: Store) {
  memory.set(name, next);
  const key = PREVIEW_KEY[name];
  if (key && !isRemote()) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  emit();
}

function useStore(name: Name) {
  return useSyncExternalStore(subscribe, () => read(name), () => EMPTY);
}

function setMember(name: Name, id: string, on: boolean) {
  const cur = read(name);
  if (Boolean(cur[id]) === on) return;
  const next = { ...cur };
  if (on) next[id] = 1;
  else delete next[id];
  write(name, next);
}

function putValue(name: Name, id: string, value: number) {
  const cur = read(name);
  if (cur[id] !== value) write(name, { ...cur, [id]: value });
}

// ---------------------------------------------------------------------------------------------------------------
// Remote mode: who the loaded data belongs to, and loading it
// ---------------------------------------------------------------------------------------------------------------

type SyncStatus = "idle" | "loading" | "ready" | "error";
type Sync = { key: string | null; status: SyncStatus };
const IDLE: Sync = { key: null, status: "idle" };

let sync: Sync = IDLE; // key = the signed-in viewer's handle (null: guest / not resolved)
let generation = 0; // bumped whenever the data is dropped or reloaded, so late responses can tell they are stale
const touched = new Map<Name, Set<string>>(); // ids changed locally since the data was last replaced
const turns = new Map<string, number>(); // latest toggle number per (store, id)
const commentLoads = new Set<string>(); // post ids whose comment likes are loaded (or loading)

function touch(name: Name, id: string) {
  let ids = touched.get(name);
  if (!ids) touched.set(name, (ids = new Set()));
  ids.add(id);
}

/** Puts server data into a store without undoing what the viewer did while it was loading. */
function merge(name: Name, loaded: Store, replace: boolean) {
  const current = read(name);
  const next: Store = replace ? { ...loaded } : { ...current, ...loaded };
  for (const id of touched.get(name) ?? []) {
    if (current[id] !== undefined) next[id] = current[id];
    else delete next[id];
  }
  write(name, next);
}

function setSync(next: Sync) {
  sync = next;
  emit();
}

/** Drops everything that belongs to the previous viewer (sign-out, or a different account). */
function resetViewerData() {
  generation++;
  memory.clear();
  touched.clear();
  turns.clear();
  commentLoads.clear();
  for (const entry of progressQueue.values()) window.clearTimeout(entry.timer);
  progressQueue.clear();
  serverProgress.clear();
}

// Rows from the browser client are read defensively: the embedded `posts(...)` / `comments(...)` object may come back
// as an object or a one-item array depending on how the relationship is typed.
function rowOf(value: unknown): Record<string, unknown> {
  const one = Array.isArray(value) ? value[0] : value;
  return typeof one === "object" && one !== null ? (one as Record<string, unknown>) : {};
}
const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);

type Loaded = {
  bookmarks: Store;
  likes: Store;
  likeCounts: Store;
  progress: Store;
  progressByPost: Map<string, number>;
};

async function fetchViewerData(): Promise<Loaded | null> {
  const supabase = createClient();
  // RLS limits all three tables to the caller's own rows, so no user id is sent. The embedded like_count is the live
  // count (the page's count can be up to REVALIDATE_SECONDS old, and may or may not include this viewer's like yet).
  const [likes, bookmarks, progress] = await Promise.all([
    supabase.from("post_likes").select("post_id,posts(like_count)"),
    supabase.from("bookmarks").select("post_id"),
    supabase.from("reading_progress").select("post_id,pct,posts(slug)"),
  ]);
  if (likes.error || bookmarks.error || progress.error) return null;

  const out: Loaded = { bookmarks: {}, likes: {}, likeCounts: {}, progress: {}, progressByPost: new Map() };
  for (const row of likes.data) {
    out.likes[row.post_id] = 1;
    const count = num(rowOf(row.posts).like_count);
    if (count !== null) out.likeCounts[row.post_id] = count;
  }
  for (const row of bookmarks.data) out.bookmarks[row.post_id] = 1;
  for (const row of progress.data) {
    const slug = text(rowOf(row.posts).slug);
    if (slug) out.progress[slug] = row.pct;
    out.progressByPost.set(row.post_id, row.pct);
  }
  return out;
}

async function loadViewerData(key: string, mine: number) {
  let loaded: Loaded | null = null;
  try {
    loaded = await fetchViewerData();
  } catch {
    loaded = null;
  }
  if (mine !== generation) return; // signed out or switched accounts while this was in flight
  if (!loaded) {
    setSync({ key, status: "error" });
    return;
  }

  merge("bookmarks", loaded.bookmarks, true);
  merge("likes", loaded.likes, true);
  merge("likesConfirmed", loaded.likes, true);
  merge("likeCounts", loaded.likeCounts, true);
  // Progress only moves forward, so a scroll that happened during the load wins when it is further along.
  const progress: Store = { ...loaded.progress };
  for (const [slug, pct] of Object.entries(read("progress"))) progress[slug] = Math.max(progress[slug] ?? 0, pct);
  write("progress", progress);
  for (const [postId, pct] of loaded.progressByPost) serverProgress.set(postId, pct);
  setSync({ key, status: "ready" });
}

function syncFor(key: string | null, force = false) {
  if (key === null) {
    if (sync.key !== null || sync.status !== "idle") {
      resetViewerData();
      setSync(IDLE);
    }
    return;
  }
  if (!force && sync.key === key && sync.status !== "error") return;
  if (sync.key !== key) resetViewerData();
  const mine = ++generation;
  setSync({ key, status: "loading" });
  void loadViewerData(key, mine);
}

/** Loads the viewer's rows once per sign-in. Every hook below calls it, so whichever mounts first does the work. */
function useViewerSync(): Sync {
  const { viewer, ready } = useViewer();
  const key = ready && viewer ? viewer.handle : null;
  useEffect(() => {
    // While the viewer is unresolved (ready = false) keep what is loaded: the identity may well be unchanged.
    if (!ready || !isRemote()) return;
    syncFor(key);
  }, [ready, key]);
  return useSyncExternalStore(subscribe, () => sync, () => IDLE);
}

// ---------------------------------------------------------------------------------------------------------------
// Toggles (like, comment like, bookmark)
// ---------------------------------------------------------------------------------------------------------------

type ToggleSpec = {
  set: Name;
  /** Likes only: what the server last confirmed, so the shown count is `base + liked - confirmed`. */
  confirmed?: Name;
  counts?: Name;
  send: (id: string, want: boolean) => Promise<ToggleResult>;
};

const BOOKMARK: ToggleSpec = { set: "bookmarks", send: toggleBookmark };
const POST_LIKE: ToggleSpec = { set: "likes", confirmed: "likesConfirmed", counts: "likeCounts", send: toggleLike };
const COMMENT_LIKE: ToggleSpec = {
  set: "commentLikes",
  confirmed: "commentLikesConfirmed",
  counts: "commentLikeCounts",
  send: toggleCommentLike,
};

function toggleLocal(name: Name, id: string): Promise<boolean> {
  const cur = read(name);
  const next = { ...cur };
  if (next[id]) delete next[id];
  else next[id] = 1;
  write(name, next);
  return Promise.resolve(true);
}

/**
 * Flips the state at once, asks the server for that exact state (idempotent, so a double tap cannot desync), then
 * settles on what the server reports. Resolves true when the server accepted it; on failure it rolls back and toasts.
 */
async function toggleRemote(spec: ToggleSpec, id: string): Promise<boolean> {
  if (sync.key === null) return false; // guests are prompted by the component; there is nothing to write
  const era = generation;
  const was = Boolean(read(spec.set)[id]);
  const want = !was;
  const slot = `${spec.set}\u0000${id}`;
  const turn = (turns.get(slot) ?? 0) + 1;
  turns.set(slot, turn);
  touch(spec.set, id);
  setMember(spec.set, id, want);

  let result: ToggleResult;
  try {
    result = await spec.send(id, want);
  } catch {
    result = { ok: false, code: "failed", message: NETWORK_FAILURE };
  }
  if (era !== generation) return false; // another account is on screen now
  const latest = turns.get(slot) === turn; // a newer tap decides the final state

  if (!result.ok) {
    if (latest) {
      setMember(spec.set, id, was);
      toast(result.message, { error: true });
    }
    return false;
  }
  if (spec.confirmed && spec.counts && result.count !== null) {
    touch(spec.confirmed, id);
    touch(spec.counts, id);
    setMember(spec.confirmed, id, result.on);
    putValue(spec.counts, id, result.count);
  }
  if (latest) setMember(spec.set, id, result.on);
  return true;
}

const flip = (spec: ToggleSpec, preview: Name, id: string): Promise<boolean> =>
  isRemote() ? toggleRemote(spec, id) : toggleLocal(preview, id);

/** Count shown next to a like button. Preview: the page's count + 1 when liked. Remote: live count, adjusted for taps in flight. */
function likeTotal(liked: Store, confirmed: Store, counts: Store, id: string, fromPage: number): number {
  if (!isRemote()) return fromPage + (liked[id] ? 1 : 0);
  return Math.max(0, (counts[id] ?? fromPage) + (liked[id] ? 1 : 0) - (confirmed[id] ? 1 : 0));
}

/** Post ids the viewer has bookmarked. `toggle` resolves true when it stuck, false when it was refused or rolled back. */
export function useBookmarks() {
  const { status } = useViewerSync();
  const store = useStore("bookmarks");
  const toggle = useCallback((id: string) => flip(BOOKMARK, "bookmarks", id), []);
  const remote = isRemote();
  return {
    has: (id: string) => Boolean(store[id]),
    toggle,
    ids: Object.keys(store),
    /** False while the viewer's list is still loading (always true in preview mode). */
    loaded: !remote || status === "ready",
    /** The list could not be loaded; `reload()` tries again. */
    failed: remote && status === "error",
    reload: reloadViewerData,
  };
}

function reloadViewerData() {
  if (sync.key !== null) syncFor(sync.key, true);
}

/** Post ids the viewer has liked. `count(id, fromPage)` is the number to show: the live count in remote mode. */
export function useLikes() {
  useViewerSync();
  const liked = useStore("likes");
  const confirmed = useStore("likesConfirmed");
  const counts = useStore("likeCounts");
  const toggle = useCallback((id: string) => flip(POST_LIKE, "likes", id), []);
  return {
    has: (id: string) => Boolean(liked[id]),
    toggle,
    ids: Object.keys(liked),
    count: (id: string, fromPage: number) => likeTotal(liked, confirmed, counts, id, fromPage),
  };
}

async function loadCommentLikes(postId: string) {
  if (sync.key === null || commentLoads.has(postId)) return;
  commentLoads.add(postId);
  const era = generation;
  let rows: unknown[] | null = null;
  try {
    // Inner join: only this viewer's likes on comments of this post. The live like_count comes along for free.
    const { data, error } = await createClient()
      .from("comment_likes")
      .select("comment_id,comments!inner(post_id,like_count)")
      .eq("comments.post_id", postId);
    rows = error ? null : data;
  } catch {
    rows = null;
  }
  if (era !== generation) return;
  if (!rows) {
    commentLoads.delete(postId); // try again next time a Comments section mounts
    return;
  }
  const liked: Store = {};
  const counts: Store = {};
  for (const row of rows) {
    const id = text(rowOf(row).comment_id);
    if (!id) continue;
    liked[id] = 1;
    const count = num(rowOf(rowOf(row).comments).like_count);
    if (count !== null) counts[id] = count;
  }
  merge("commentLikes", liked, false);
  merge("commentLikesConfirmed", liked, false);
  merge("commentLikeCounts", counts, false);
}

/** The viewer's likes on one post's comments. In preview mode they live in memory only (as the old component state did). */
export function useCommentLikes(postId: string) {
  const state = useViewerSync();
  const liked = useStore("commentLikes");
  const confirmed = useStore("commentLikesConfirmed");
  const counts = useStore("commentLikeCounts");
  useEffect(() => {
    if (isRemote() && state.key !== null) void loadCommentLikes(postId);
  }, [postId, state.key]);
  const toggle = useCallback((id: string) => flip(COMMENT_LIKE, "commentLikes", id), []);
  return {
    has: (id: string) => Boolean(liked[id]),
    toggle,
    count: (id: string, fromPage: number) => likeTotal(liked, confirmed, counts, id, fromPage),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Reading progress
// ---------------------------------------------------------------------------------------------------------------

const SAVE_EVERY_MS = 5000;
const progressQueue = new Map<string, { pct: number; timer: number | undefined }>(); // post id -> next value to send
const serverProgress = new Map<string, number>(); // post id -> highest value the server is known to hold
let flushHooked = false;

function flushProgress(postId: string) {
  const entry = progressQueue.get(postId);
  if (!entry) return;
  window.clearTimeout(entry.timer);
  progressQueue.delete(postId);
  if (entry.pct <= (serverProgress.get(postId) ?? 0)) return;
  const era = generation;
  // Silent on failure: the next scroll queues the value again.
  saveProgress(postId, entry.pct).then(
    (result) => {
      if (result.ok && era === generation) serverProgress.set(postId, Math.max(serverProgress.get(postId) ?? 0, entry.pct));
    },
    () => {},
  );
}

function queueProgress(postId: string, pct: number) {
  if (pct <= (serverProgress.get(postId) ?? 0)) return;
  if (!flushHooked) {
    flushHooked = true;
    // Best effort when the tab is hidden or closed (a server action may be cut off mid-flight on unload).
    const flushAll = () => [...progressQueue.keys()].forEach(flushProgress);
    document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flushAll());
    window.addEventListener("pagehide", flushAll);
  }
  const entry = progressQueue.get(postId) ?? { pct, timer: undefined };
  entry.pct = Math.max(entry.pct, pct);
  progressQueue.set(postId, entry);
  if (entry.pct >= 100) return flushProgress(postId);
  // Throttle: at most one save per article every SAVE_EVERY_MS while scrolling, always with the latest value.
  if (entry.timer === undefined) entry.timer = window.setTimeout(() => flushProgress(postId), SAVE_EVERY_MS);
}

function setProgress(slug: string, raw: number, postId: string | undefined) {
  const rounded = checkProgress(raw);
  if (rounded === null) return;
  const remote = isRemote();
  if (remote && sync.key === null) return; // progress is kept for signed-in readers only
  const cur = read("progress");
  const v = Math.max(cur[slug] ?? 0, rounded);
  if (v === cur[slug] || (remote && v === 0)) return;
  write("progress", { ...cur, [slug]: v });
  if (remote && postId) queueProgress(postId, v);
}

/**
 * Reading progress 0..100 per article slug: drives the progress bars on cards.
 * `set(slug, pct, postId)` only moves forward; with Supabase configured, `postId` is what gets saved (throttled).
 */
export function useReadProgress() {
  useViewerSync();
  const store = useStore("progress");
  const set = useCallback((slug: string, pct: number, postId?: string) => setProgress(slug, pct, postId), []);
  return { get: (slug: string) => store[slug] ?? 0, set };
}
