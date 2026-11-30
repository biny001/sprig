"use client";
// One shared store behind the bell badge (top bar) and the /notifications page, so marking something read on the page
// moves the badge in the same frame. Live data only: with Supabase NOT configured nothing here runs (no listeners, no
// requests) and the page falls back to the mock list.
//
// Freshness, no realtime and no polling timer: the count is re-read on every navigation and when the window regains
// focus (throttled). Next dispatches Server Actions one at a time, so these reads run in the browser (notifications-data.ts)
// and only the mutations go through Server Actions (src/lib/blog/actions-notifications.ts).
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useAuthor } from "@/components/shell/site-data";
import { toast } from "@/components/shell/toast";
import { markAllNotificationsRead, markNotificationRead } from "@/lib/blog/actions-notifications";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { Role } from "@/lib/viewer";
import { useViewer } from "@/lib/viewer-context";
import {
  fetchAuthorNotifications,
  fetchAuthorUnreadCount,
  fetchReaderNotifications,
  fetchReaderUnreadCount,
  fetchReaderUserId,
  markAllReaderRead,
  markReaderPostsRead,
} from "./notifications-data";
import { NOTIFICATION_LIST_LIMIT, type NotificationItem } from "./notification-types";

type Who = Exclude<Role, "guest">;
type AuthorLite = { name: string; initial: string };
type ListStatus = "idle" | "loading" | "ready" | "error";

type Snapshot = {
  /** Whose numbers these are ("author:handle"). A different viewer resets everything, so nobody sees someone else's badge. */
  owner: string | null;
  /** null until the first count resolves: the badge stays hidden instead of flashing 0. */
  unread: number | null;
  /** null until the list has loaded once. */
  items: NotificationItem[] | null;
  listStatus: ListStatus;
};

const INITIAL: Snapshot = { owner: null, unread: null, items: null, listStatus: "idle" };
const NO_AUTHOR: AuthorLite = { name: "", initial: "" };
const EMPTY: NotificationItem[] = [];

/** Focus / tab-visible events within this window of the last read are ignored. Navigation always reads. */
const MIN_INTERVAL_MS = 20_000;

let snap: Snapshot = INITIAL;
/** Bumped on every optimistic change and every owner change: a read that started before it is stale and is dropped. */
let stamp = 0;
let listMounted = 0;
let reader: { owner: string; id: string } | null = null;
const lastRun = { count: 0, list: 0 };
const inflight: { count: Promise<void> | null; list: Promise<void> | null } = { count: null, list: null };
const listeners = new Set<() => void>();

function set(patch: Partial<Snapshot>) {
  snap = { ...snap, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => snap;
const getServerSnapshot = () => INITIAL;

function adopt(owner: string) {
  if (snap.owner === owner) return;
  stamp++;
  reader = null;
  lastRun.count = 0;
  lastRun.list = 0;
  inflight.count = null;
  inflight.list = null;
  snap = { ...INITIAL, owner };
  listeners.forEach((listener) => listener());
}

// Never log message text; "which read failed" is enough to debug.
function logFailure(what: string) {
  console.error(`[notifications] ${what} failed`);
}

function dedupe(kind: "count" | "list", job: () => Promise<void>): Promise<void> {
  const running = inflight[kind];
  if (running) return running;
  const promise: Promise<void> = job().finally(() => {
    if (inflight[kind] === promise) inflight[kind] = null;
  });
  inflight[kind] = promise;
  return promise;
}

/** A reader's account id (the key of their device-local watermark), resolved once per owner. */
async function readerIdFor(owner: string): Promise<string> {
  if (reader?.owner === owner) return reader.id;
  const id = await fetchReaderUserId();
  if (snap.owner === owner) reader = { owner, id };
  return id;
}

// ---------------------------------------------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------------------------------------------

/** Re-reads the unread count only (one head query for the author, one id-only query for a reader). */
function runCount(who: Who): Promise<void> {
  return dedupe("count", async () => {
    const owner = snap.owner;
    if (!owner) return;
    const mine = stamp;
    try {
      const unread = who === "author" ? await fetchAuthorUnreadCount() : await fetchReaderUnreadCount(await readerIdFor(owner));
      if (stamp === mine) set({ unread });
    } catch {
      logFailure("count"); // keep the last known number; a badge that vanishes on a blip is worse than a stale one
    }
  });
}

function refreshCount(who: Who, force: boolean): Promise<void> {
  if (!snap.owner) return Promise.resolve();
  // A mounted list reloads on the same triggers and carries the count with it.
  if (listMounted > 0) return inflight.list ?? Promise.resolve();
  if (!force && Date.now() - lastRun.count < MIN_INTERVAL_MS) return Promise.resolve();
  lastRun.count = Date.now();
  return runCount(who);
}

function refreshList(who: Who, author: AuthorLite, force: boolean): Promise<void> {
  if (!snap.owner) return Promise.resolve();
  if (!force && Date.now() - lastRun.list < MIN_INTERVAL_MS) return Promise.resolve();
  lastRun.list = Date.now();
  return dedupe("list", async () => {
    const owner = snap.owner;
    if (!owner) return;
    const mine = stamp;
    // Only the very first load shows the skeleton; later reloads swap the rows in place.
    if (snap.items === null) set({ listStatus: "loading" });
    try {
      const items = who === "author" ? await fetchAuthorNotifications() : await fetchReaderNotifications(await readerIdFor(owner), author);
      if (stamp !== mine) return;
      // The list holds at most NOTIFICATION_LIST_LIMIT rows. Under that it IS the full set, so the badge follows it;
      // at the limit there may be more unread rows than shown, so ask the database.
      const full = items.length < NOTIFICATION_LIST_LIMIT;
      set({ items, listStatus: "ready", ...(full ? { unread: items.filter((item) => item.unread).length } : {}) });
      if (!full) void runCount(who);
    } catch {
      logFailure("list");
      if (stamp === mine) set({ listStatus: snap.items === null ? "error" : "ready" });
    }
  });
}

// ---------------------------------------------------------------------------------------------------------------
// Mutations (optimistic; the author's go through Server Actions, a reader's are device-local)
// ---------------------------------------------------------------------------------------------------------------

const COULD_NOT_SAVE = "Couldn't mark it as read. Try again in a moment.";

async function markOneRead(who: Who, id: string) {
  const owner = snap.owner;
  const target = snap.items?.find((item) => item.id === id);
  if (!owner || !snap.items || !target?.unread) return;

  stamp++;
  set({
    items: snap.items.map((item) => (item.id === id ? { ...item, unread: false } : item)),
    unread: Math.max(0, (snap.unread ?? 1) - 1),
  });

  if (who === "reader") {
    if (reader?.owner === owner) markReaderPostsRead(reader.id, [id]);
    return;
  }

  const result = await markNotificationRead(id);
  if (snap.owner !== owner) return;
  if (!result.ok) {
    stamp++;
    set({
      items: snap.items?.map((item) => (item.id === id ? { ...item, unread: true } : item)) ?? snap.items,
      unread: (snap.unread ?? 0) + 1,
    });
    toast(COULD_NOT_SAVE, { error: true });
  }
  void runCount(who); // settle on the database's number
}

async function markAllRead(who: Who) {
  const owner = snap.owner;
  const before = snap;
  if (!owner || !before.items || (before.unread ?? 0) === 0) return;

  stamp++;
  set({ items: before.items.map((item) => (item.unread ? { ...item, unread: false } : item)), unread: 0 });

  if (who === "reader") {
    if (reader?.owner === owner) markAllReaderRead(reader.id);
    return;
  }

  const result = await markAllNotificationsRead();
  if (snap.owner !== owner) return;
  if (!result.ok) {
    stamp++;
    set({ items: before.items, unread: before.unread });
    toast("Couldn't mark everything as read. Try again in a moment.", { error: true });
  }
  void runCount(who);
}

// ---------------------------------------------------------------------------------------------------------------
// Hooks
// ---------------------------------------------------------------------------------------------------------------

/**
 * Keeps the store attached to the current viewer and fresh: a read on mount and on every navigation, and again when
 * the window regains focus or the tab becomes visible (throttled). No-op for guests and without Supabase.
 */
function useFeedSync(wantList: boolean, author: AuthorLite) {
  const { viewer, role, ready } = useViewer();
  const pathname = usePathname();
  const who: Who | null = isSupabaseConfigured() && ready && viewer && role !== "guest" ? role : null;
  const owner = who && viewer ? `${who}:${viewer.handle}` : null;
  const { name, initial } = author;

  useEffect(() => {
    if (owner) adopt(owner);
  }, [owner]);

  useEffect(() => {
    if (!wantList) return;
    listMounted++;
    return () => {
      listMounted--;
    };
  }, [wantList]);

  // Navigation (and first mount): always read.
  useEffect(() => {
    if (!who || !owner) return;
    void (wantList ? refreshList(who, { name, initial }, true) : refreshCount(who, true));
  }, [who, owner, pathname, wantList, name, initial]);

  // Window focus / tab visible: read again, at most every MIN_INTERVAL_MS.
  useEffect(() => {
    if (!who || !owner) return;
    const wake = () => {
      if (document.visibilityState !== "visible") return;
      void (wantList ? refreshList(who, { name, initial }, false) : refreshCount(who, false));
    };
    window.addEventListener("focus", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      window.removeEventListener("focus", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [who, owner, wantList, name, initial]);

  return { owner, who, role, ready };
}

/** Unread count for the bell. 0 for guests, without Supabase, and until the first read resolves. */
export function useUnreadCount(): number {
  const { owner } = useFeedSync(false, NO_AUTHOR);
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return owner !== null && state.owner === owner ? (state.unread ?? 0) : 0;
}

/** The /notifications list: rows, load status and the mark-read actions. */
export function useNotificationFeed() {
  const author = useAuthor();
  const { owner, who, role, ready } = useFeedSync(true, author);
  const state = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const mine = owner !== null && state.owner === owner;
  const status: "loading" | "ready" | "error" = !mine || state.listStatus === "idle" || state.listStatus === "loading" ? "loading" : state.listStatus;
  const items = mine && state.items ? state.items : EMPTY;
  const unread = mine ? (state.unread ?? 0) : 0;

  const { name, initial } = author;
  const markRead = useCallback((id: string) => {
    if (who) void markOneRead(who, id);
  }, [who]);
  const markAll = useCallback(() => {
    if (who) void markAllRead(who);
  }, [who]);
  const retry = useCallback(() => {
    if (who) void refreshList(who, { name, initial }, true);
  }, [who, name, initial]);

  return { ready, role, status, items, unread, markRead, markAll, retry };
}
