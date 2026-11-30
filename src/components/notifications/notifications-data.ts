// Live notification reads, run in the BROWSER with the viewer's own session (anon key + their JWT), so RLS is the gate:
// `notifications_select_own` returns only the caller's rows. Mutations are Server Actions (actions-notifications.ts).
//
// Two sources, one list shape (NotificationItem):
//  * AUTHOR: real rows from `notifications` (written by triggers: a like or a comment on a post), joined to the actor's
//    name and to the post (title, slug, kind) for the link.
//  * READER: the database writes nothing for readers, on purpose (no per-reader fan-out rows, no reader data stored).
//    Their "notifications" are the posts the author published in the last 30 days. What counts as new is a watermark
//    kept on this device (localStorage, keyed by account id): posts newer than the last "mark all read".
//
// Every function throws on a failed query; the store (notifications-store.ts) turns that into the error state.
import { noteTitle } from "@/components/note/links";
import { createClient } from "@/lib/supabase/client";
import { NOTIFICATION_LIST_LIMIT, type NotificationItem } from "./notification-types";

type Row = Record<string, unknown>;
const isRow = (value: unknown): value is Row => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string | null => (typeof value === "string" ? value : null);
/** An embedded to-one relation arrives as an object; accept a one-element array too. */
const one = (value: unknown): Row | null => (Array.isArray(value) ? (isRow(value[0]) ? value[0] : null) : isRow(value) ? value : null);
const minutesSince = (iso: string, now: number) => Math.max(0, (now - Date.parse(iso)) / 60_000);

const QUOTE_MAX = 240;
const clip = (value: string, max: number) => (value.length > max ? `${value.slice(0, max).trimEnd()}…` : value);

/** Rows come back untyped until generated database types exist, so lists are narrowed by hand. */
function rowsOf(data: unknown): Row[] {
  return Array.isArray(data) ? data.filter(isRow) : [];
}

function fail(error: { code?: string; message: string }): never {
  throw new Error(error.code ? `Supabase error ${error.code}` : "Supabase request failed");
}

// ---------------------------------------------------------------------------------------------------------------
// Author
// ---------------------------------------------------------------------------------------------------------------

/** Every unread row. A head count: no rows travel, and the partial index on (user_id) where read_at is null covers it. */
export async function fetchAuthorUnreadCount(): Promise<number> {
  const { count, error } = await createClient()
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .is("read_at", null);
  if (error) fail(error);
  return count ?? 0;
}

// Post BODIES are deliberately not embedded: an article body can be 100 KB and would repeat for every notification.
const AUTHOR_SELECT =
  "id,kind,created_at,read_at,post_id,actor:profiles!notifications_actor_id_fkey(name),post:posts!notifications_post_id_fkey(kind,slug,title),comment:comments!notifications_comment_id_fkey(body)";

export async function fetchAuthorNotifications(): Promise<NotificationItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from("notifications")
    .select(AUTHOR_SELECT)
    .order("created_at", { ascending: false })
    .limit(NOTIFICATION_LIST_LIMIT);
  if (error) fail(error);
  const rows = rowsOf(data);

  // A note has no title, so its label is a snippet of its text: one small follow-up query, only for the notes involved.
  const noteIds = [
    ...new Set(
      rows.flatMap((row) => {
        const postId = text(row.post_id);
        return one(row.post)?.kind === "note" && postId ? [postId] : [];
      }),
    ),
  ];
  const noteText = new Map<string, string>();
  if (noteIds.length > 0) {
    const { data: notes, error: notesError } = await supabase.from("posts").select("id,body").in("id", noteIds);
    // A failed snippet lookup must not hide the notifications themselves: those rows fall back to "a note".
    if (!notesError) {
      for (const note of rowsOf(notes)) {
        const id = text(note.id);
        const body = text(note.body);
        if (id && body) noteText.set(id, noteTitle(body, 50));
      }
    }
  }

  const now = Date.now();
  const items: NotificationItem[] = [];
  for (const row of rows) {
    const id = text(row.id);
    const createdAt = text(row.created_at);
    const postId = text(row.post_id);
    const kind = row.kind;
    if (!id || !createdAt || !postId || (kind !== "like" && kind !== "comment")) continue;

    const post = one(row.post);
    const slug = text(post?.slug);
    const isNote = post?.kind === "note";
    const page = isNote ? `/n/${encodeURIComponent(postId)}` : slug ? `/p/${encodeURIComponent(slug)}` : "/";
    const href = kind === "comment" && page !== "/" ? `${page}#comments` : page;

    const title = isNote ? (noteText.get(postId) ?? "a note") : (text(post?.title)?.trim() || "a post");
    const quote = kind === "comment" ? text(one(row.comment)?.body)?.trim() : undefined;

    items.push({
      id,
      kind,
      minutesAgo: minutesSince(createdAt, now),
      actor: { name: text(one(row.actor)?.name)?.trim() || "A reader" },
      action: `${kind === "like" ? "liked" : "commented on"}${isNote ? " your note" : ""}`,
      target: title,
      quote: quote ? clip(quote, QUOTE_MAX) : undefined,
      href,
      unread: row.read_at === null,
    });
  }
  return items;
}

// ---------------------------------------------------------------------------------------------------------------
// Reader: new posts since the last "mark all read" on this device
// ---------------------------------------------------------------------------------------------------------------

/** How far back the reader's list looks. */
const WINDOW_DAYS = 30;
const MAX_READ_IDS = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

type Seen = { seenAt: string; readIds: string[] };

const seenKey = (userId: string) => `sprig:notifications-seen:${userId}`;

function saveSeen(userId: string, seen: Seen) {
  try {
    localStorage.setItem(seenKey(userId), JSON.stringify(seen));
  } catch {}
}

/**
 * This device's watermark for `userId`. The first time (no entry yet) it starts at "now": a reader who just joined is not
 * handed a badge for the whole back catalogue, only for what is published from here on.
 */
function loadSeen(userId: string): Seen {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(seenKey(userId)) ?? "null");
    if (isRow(parsed)) {
      const seenAt = text(parsed.seenAt);
      if (seenAt && !Number.isNaN(Date.parse(seenAt))) {
        const readIds = Array.isArray(parsed.readIds) ? parsed.readIds.filter((x): x is string => typeof x === "string") : [];
        return { seenAt, readIds };
      }
    }
  } catch {}
  const fresh: Seen = { seenAt: new Date().toISOString(), readIds: [] };
  saveSeen(userId, fresh);
  return fresh;
}

/** The signed-in account id, from the verified JWT (local check; no network unless the token needs a refresh). */
export async function fetchReaderUserId(): Promise<string> {
  const { data, error } = await createClient().auth.getClaims();
  const sub = data?.claims.sub;
  if (error || !sub) throw new Error("No signed-in user");
  return sub;
}

const isNew = (publishedAt: string, id: string, seen: Seen) => Date.parse(publishedAt) > Date.parse(seen.seenAt) && !seen.readIds.includes(id);
const cutoff = () => new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString();

/** Published posts newer than this device's watermark and not opened one by one. Ids only: tiny. */
export async function fetchReaderUnreadCount(userId: string): Promise<number> {
  const seen = loadSeen(userId);
  const since = Date.parse(seen.seenAt) > Date.parse(cutoff()) ? seen.seenAt : cutoff();
  const { data, error } = await createClient()
    .from("posts")
    .select("id,published_at")
    .eq("status", "published")
    .gt("published_at", since)
    .limit(NOTIFICATION_LIST_LIMIT);
  if (error) fail(error);
  return rowsOf(data).filter((row) => {
    const id = text(row.id);
    const publishedAt = text(row.published_at);
    return id && publishedAt && isNew(publishedAt, id, seen);
  }).length;
}

export async function fetchReaderNotifications(userId: string, author: { name: string; initial: string }): Promise<NotificationItem[]> {
  const supabase = createClient();
  const seen = loadSeen(userId);
  const since = cutoff();
  // Two narrow queries instead of one wide one: only notes need `body` (<= 280 chars); an article body can be 100 KB.
  const [articles, notes] = await Promise.all([
    supabase
      .from("posts")
      .select("id,slug,title,published_at")
      .eq("status", "published")
      .eq("kind", "article")
      .gte("published_at", since)
      .order("published_at", { ascending: false })
      .limit(NOTIFICATION_LIST_LIMIT),
    supabase
      .from("posts")
      .select("id,body,published_at")
      .eq("status", "published")
      .eq("kind", "note")
      .gte("published_at", since)
      .order("published_at", { ascending: false })
      .limit(NOTIFICATION_LIST_LIMIT),
  ]);
  if (articles.error) fail(articles.error);
  if (notes.error) fail(notes.error);

  const now = Date.now();
  const actor = { name: author.name, initial: author.initial };
  const items: NotificationItem[] = [];

  for (const row of rowsOf(articles.data)) {
    const id = text(row.id);
    const slug = text(row.slug);
    const publishedAt = text(row.published_at);
    if (!id || !slug || !publishedAt) continue;
    items.push({
      id,
      kind: "article",
      minutesAgo: minutesSince(publishedAt, now),
      actor,
      action: "published a new article",
      target: text(row.title)?.trim() || "Untitled",
      href: `/p/${encodeURIComponent(slug)}`,
      unread: isNew(publishedAt, id, seen),
    });
  }
  for (const row of rowsOf(notes.data)) {
    const id = text(row.id);
    const body = text(row.body);
    const publishedAt = text(row.published_at);
    if (!id || !body || !publishedAt) continue;
    items.push({
      id,
      kind: "note",
      minutesAgo: minutesSince(publishedAt, now),
      actor,
      action: "shared a quick note",
      quote: clip(body.trim(), QUOTE_MAX),
      href: `/n/${encodeURIComponent(id)}`,
      unread: isNew(publishedAt, id, seen),
    });
  }

  // minutesAgo is measured from one `now`, so ascending age is newest first.
  return items.sort((a, b) => a.minutesAgo - b.minutesAgo).slice(0, NOTIFICATION_LIST_LIMIT);
}

/** Remember that these posts were opened (device-local). Keeps the newest MAX_READ_IDS. */
export function markReaderPostsRead(userId: string, ids: string[]) {
  const seen = loadSeen(userId);
  const merged = [...seen.readIds, ...ids.filter((id) => !seen.readIds.includes(id))];
  saveSeen(userId, { seenAt: seen.seenAt, readIds: merged.slice(-MAX_READ_IDS) });
}

/** Move the watermark to now: everything published so far counts as read. */
export function markAllReaderRead(userId: string) {
  saveSeen(userId, { seenAt: new Date().toISOString(), readIds: [] });
}
