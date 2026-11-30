"use client";

import { useCallback, useMemo, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { CheckCheck, CircleAlert, FileText, MessageCircle, StickyNote, TrendingUp } from "lucide-react";
import { LikeIcon } from "@/components/icons/brand-icons";
import { LockBadgeIcon, MailIcon, NotificationIcon } from "@/components/icons/shell-icons";
import { RailAvatar } from "@/components/rail/rail-avatar";
import { useAuthor } from "@/components/shell/site-data";
import { Skeleton } from "@/components/shell/skeleton";
import { readerSignInEnabled } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import { useViewer } from "@/lib/viewer-context";
import { notificationsFor } from "./mock-notifications";
import { formatAge, NOTIFICATION_LIST_LIMIT, type NotificationItem, type NotificationKind } from "./notification-types";
import { useNotificationFeed } from "./notifications-store";

// Two data sources behind one look:
//  * Supabase configured: the real list (notifications-store.ts). Author: likes and comments on their posts.
//    Reader: new posts and notes from the author.
//  * Not configured: the mock list with read state in localStorage (PREVIEW ONLY, unchanged).
// isSupabaseConfigured() is inlined at build time, so a page always takes the same branch.

/* ------------------------------------------------------------------ */
/* Header action                                                       */
/* ------------------------------------------------------------------ */

/** "Mark all read" for the page header (hidden for guests). */
export function NotificationsActions() {
  return isSupabaseConfigured() ? <LiveActions /> : <MockActions />;
}

function MarkAllButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12.5px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
    >
      <CheckCheck className="h-4 w-4" strokeWidth={2.2} />
      <span className="max-sm:hidden">Mark all read</span>
      <span className="sm:hidden">Read all</span>
    </button>
  );
}

function LiveActions() {
  const { ready, role, unread, markAll } = useNotificationFeed();
  if (!ready || role === "guest") return null;
  return <MarkAllButton disabled={unread === 0} onClick={markAll} />;
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */

export function NotificationsList() {
  return isSupabaseConfigured() ? <LiveList /> : <MockList />;
}

function LiveList() {
  const { ready, role, status, items, unread, markRead, retry } = useNotificationFeed();
  const author = useAuthor();

  if (!ready || (role !== "guest" && status === "loading")) return <ListSkeleton />;
  if (role === "guest") return <SignInPrompt body="Get a heads-up when a new article or note is published." />;
  if (status === "error") return <ErrorState onRetry={retry} />;
  if (items.length === 0) {
    return role === "author" ? (
      <StatePanel
        icon={<NotificationIcon className="h-7 w-7" strokeWidth={1.9} />}
        title="No likes or comments yet"
        body="When a reader likes or comments on one of your posts, it shows up here."
      />
    ) : (
      <StatePanel
        icon={<NotificationIcon className="h-7 w-7" strokeWidth={1.9} />}
        title="No new posts yet"
        body={`Articles and notes from ${author.name} show up here for 30 days after they're published.`}
      />
    );
  }

  const atLimit = items.length >= NOTIFICATION_LIST_LIMIT;
  return (
    <GroupedList
      items={items}
      onOpen={markRead}
      footer={atLimit ? `Showing your latest ${NOTIFICATION_LIST_LIMIT}.` : unread === 0 ? "You’re all caught up." : null}
    />
  );
}

function ListSkeleton() {
  return (
    <section aria-busy="true" className="space-y-5 pt-1">
      <p role="status" className="sr-only">
        Loading notifications
      </p>
      <ul aria-hidden="true" className="space-y-0.5 rounded-2xl border border-border bg-card p-1.5 shadow-[0_2px_0_var(--border-shadow)]">
        {[0, 1, 2].map((i) => (
          <li key={i} className="flex gap-3 px-2.5 py-2.5">
            <Skeleton className="size-10" />
            <span className="min-w-0 flex-1 space-y-2 pt-1">
              <Skeleton className="h-3.5 w-3/4 rounded-md" />
              <Skeleton className="h-3 w-1/3 rounded-md" />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const BUCKETS = [
  { label: "Today", max: 60 * 24 },
  { label: "This week", max: 60 * 24 * 7 },
  { label: "Earlier", max: Infinity },
];

function GroupedList({ items, onOpen, footer }: { items: NotificationItem[]; onOpen: (id: string) => void; footer: string | null }) {
  const groups = BUCKETS.map((b, i) => ({
    label: b.label,
    items: items.filter((n) => n.minutesAgo < b.max && (i === 0 || n.minutesAgo >= BUCKETS[i - 1].max)),
  })).filter((g) => g.items.length);

  return (
    <div className="space-y-5 pt-1">
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h2 className="mb-2.5 px-1 text-[10.5px] font-bold uppercase tracking-[0.16em] text-muted-foreground">{g.label}</h2>
          <ul className="space-y-0.5 rounded-2xl border border-border bg-card p-1.5 text-card-foreground shadow-[0_2px_0_var(--border-shadow)]">
            {g.items.map((n) => (
              <li key={n.id}>
                <NotificationRow n={n} onOpen={() => onOpen(n.id)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
      {footer ? <p className="pt-1 text-center text-[12.5px] text-muted-foreground">{footer}</p> : null}
    </div>
  );
}

const BADGE: Partial<Record<NotificationKind, { className: string; icon: ReactNode }>> = {
  article: { className: "bg-primary text-primary-foreground", icon: <FileText className="h-3 w-3" strokeWidth={2.6} /> },
  note: { className: "bg-(--color-streak) text-white", icon: <StickyNote className="h-3 w-3" strokeWidth={2.6} /> },
  reply: { className: "bg-(--color-zap) text-white", icon: <MessageCircle className="h-3 w-3" strokeWidth={2.6} /> },
  comment: { className: "bg-(--color-zap) text-white", icon: <MessageCircle className="h-3 w-3" strokeWidth={2.6} /> },
  like: { className: "bg-rose-500 text-white", icon: <LikeIcon filled className="h-3 w-3 [--card:var(--color-rose-500)]" /> },
};

const SYSTEM: Partial<Record<NotificationKind, { className: string; icon: ReactNode }>> = {
  subscribers: { className: "bg-(--color-gem)/12 ring-(--color-gem)/20 text-(--color-gem)", icon: <MailIcon className="h-5 w-5" strokeWidth={2} /> },
  milestone: { className: "bg-amber-500/12 ring-amber-500/20 text-amber-500", icon: <TrendingUp className="h-5 w-5" strokeWidth={2.2} /> },
};

function NotificationRow({ n, onOpen }: { n: NotificationItem; onOpen: () => void }) {
  const badge = BADGE[n.kind];
  const system = SYSTEM[n.kind];
  return (
    <Link
      href={n.href}
      onClick={onOpen}
      className="group flex gap-3 rounded-xl px-2.5 py-2.5 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/40"
    >
      <span className="relative mt-0.5 shrink-0 self-start">
        {n.actor ? (
          <RailAvatar name={n.actor.name} label={n.actor.initial} className="size-10 [&>span]:text-[14px]" />
        ) : (
          <span className={cn("flex size-10 items-center justify-center rounded-full ring-1 ring-inset", system?.className)}>{system?.icon}</span>
        )}
        {n.actor && badge ? (
          <span className={cn("absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full ring-2 ring-card", badge.className)}>
            {badge.icon}
          </span>
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        {/* "<Actor> <action> <Post>" or, for system notices about a post, "<Post> <action>". */}
        <span className="block text-[14px] leading-5 text-foreground/85">
          {n.actor ? <span className="font-bold text-foreground">{n.actor.name} </span> : null}
          {n.target && !n.actor ? <span className="font-semibold text-foreground group-hover:underline">{n.target} </span> : null}
          {n.action}
          {n.target && n.actor ? (
            <>
              {" "}
              <span className="font-semibold text-foreground group-hover:underline">{n.target}</span>
            </>
          ) : null}
        </span>
        {n.quote ? (
          <span className="mt-1.5 line-clamp-2 block rounded-xl bg-muted/70 px-3 py-2 text-[13px] leading-[18px] text-muted-foreground">
            {n.quote}
          </span>
        ) : null}
        <span className="mt-1 block text-[12px] text-muted-foreground tabular-nums">{formatAge(n.minutesAgo)}</span>
      </span>
      {n.unread ? (
        <>
          <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-primary" />
          <span className="sr-only">Unread</span>
        </>
      ) : (
        <span aria-hidden="true" className="w-2 shrink-0" />
      )}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Empty, error and guest panels                                       */
/* ------------------------------------------------------------------ */

const panelButton =
  "inline-flex h-11 flex-1 items-center justify-center rounded-full border-2 border-border bg-card text-[14.5px] font-extrabold text-foreground shadow-[0_3px_0_var(--border)] transition-all hover:bg-muted active:translate-y-0.5 active:shadow-none";

function StatePanel({
  icon,
  title,
  body,
  tone = "primary",
  locked = false,
  role,
  children,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  tone?: "primary" | "destructive";
  /** Padlock badge on the icon (guest prompt). */
  locked?: boolean;
  role?: "alert";
  children?: ReactNode;
}) {
  return (
    <section
      role={role}
      className="flex flex-col items-center rounded-2xl border border-border bg-card px-6 pb-8 pt-9 text-center text-card-foreground shadow-[0_2px_0_var(--border-shadow)]"
    >
      <span
        className={cn(
          "relative flex h-14 w-14 items-center justify-center rounded-2xl",
          tone === "destructive" ? "bg-destructive/10 text-destructive" : "bg-primary/12 text-primary",
        )}
      >
        {icon}
        {locked ? (
          <span className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-card bg-muted text-muted-foreground">
            <LockBadgeIcon className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </span>
      <h2 className="mt-4 text-[17px] font-extrabold tracking-tight text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-[340px] text-[13.5px] leading-relaxed text-muted-foreground">{body}</p>
      {children}
    </section>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <StatePanel
      role="alert"
      tone="destructive"
      icon={<CircleAlert className="h-7 w-7" strokeWidth={1.9} />}
      title="Couldn't load your notifications"
      body="We couldn't reach the server. Check your connection, then try again."
    >
      <div className="mt-5 flex w-full max-w-[300px]">
        <button type="button" onClick={onRetry} className={cn(panelButton, "cursor-pointer")}>
          Try again
        </button>
      </div>
    </StatePanel>
  );
}

function SignInPrompt({ body }: { body: string }) {
  // Readers can only sign in with Google: without it, do not describe reader notifications (the author still signs in here).
  const text = readerSignInEnabled() ? body : "Notifications appear here once you're signed in.";
  return (
    <StatePanel icon={<NotificationIcon className="h-7 w-7" strokeWidth={1.9} />} locked title="Sign in to see notifications" body={text}>
      <div className="mt-5 flex w-full max-w-[300px]">
        <Link
          href="/login?next=%2Fnotifications"
          className="inline-flex h-11 flex-1 items-center justify-center rounded-full bg-primary text-[14.5px] font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] transition-all hover:brightness-105 active:translate-y-0.5 active:[box-shadow:none]"
        >
          Sign in
        </Link>
      </div>
    </StatePanel>
  );
}

/* ------------------------------------------------------------------ */
/* PREVIEW ONLY: mock list, read state in localStorage                 */
/* ------------------------------------------------------------------ */

const KEY = "sprig:notifications-read";
const EMPTY: string[] = [];
const listeners = new Set<() => void>();
let cache: string[] | null = null;

function readIds(): string[] {
  if (cache) return cache;
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    cache = [];
  }
  return cache;
}

function writeIds(ids: string[]) {
  cache = ids;
  try {
    localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {}
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function useMockNotifications() {
  const { viewer, role } = useViewer();
  const readSet = useSyncExternalStore(subscribe, readIds, () => EMPTY);
  const items = useMemo(() => {
    const read = new Set(readSet);
    return notificationsFor(role, viewer).map((n) => ({ ...n, unread: Boolean(n.unread) && !read.has(n.id) }));
  }, [role, viewer, readSet]);
  const markRead = useCallback((ids: string[]) => {
    const cur = readIds();
    const next = ids.filter((id) => !cur.includes(id));
    if (next.length) writeIds([...cur, ...next]);
  }, []);
  return { role, items, unreadCount: items.filter((n) => n.unread).length, markRead };
}

function MockActions() {
  const { role, items, unreadCount, markRead } = useMockNotifications();
  if (role === "guest") return null;
  return <MarkAllButton disabled={unreadCount === 0} onClick={() => markRead(items.map((n) => n.id))} />;
}

function MockList() {
  const { role, items, markRead } = useMockNotifications();
  if (role === "guest") return <SignInPrompt body="Get a heads-up when a new article lands or someone replies to you." />;
  return <GroupedList items={items} onOpen={(id) => markRead([id])} footer={"You’re all caught up."} />;
}
