// Mock notifications per role. TODO(phase 2): a `notifications` table (or derived from comments/likes/posts).
import { author, readers } from "@/lib/blog/data";
import type { Role, Viewer } from "@/lib/viewer";

export type NotificationKind = "article" | "note" | "reply" | "comment" | "like" | "subscribers" | "milestone";

export type MockNotification = {
  id: string;
  kind: NotificationKind;
  /** Age in minutes (keeps the mock "fresh" whenever it is viewed). */
  minutesAgo: number;
  /** Who did it; omitted for system notices (subscribers, milestones). */
  actor?: { name: string; initial?: string };
  /** Text after the actor's name (or the whole line when there is no actor). */
  action: string;
  /** Post title in bold: after the action, or first when there is no actor. */
  target?: string;
  quote?: string;
  href: string;
  /** Unread until the viewer opens it or marks all read. */
  unread?: boolean;
};

const mara = { name: author.name, initial: author.initial };
const [rowan, mira, dax, kenji] = readers;

export function notificationsFor(role: Role, viewer: Viewer | null): MockNotification[] {
  if (role === "author") {
    return [
      { id: "au-1", kind: "comment", minutesAgo: 38, actor: rowan, action: "commented on", target: "The case for slow software",
        quote: "Undo instead of confirm should be a law.", href: "/p/the-case-for-slow-software", unread: true },
      { id: "au-2", kind: "like", minutesAgo: 95, actor: mira, action: "and 23 others liked", target: "The case for slow software",
        href: "/p/the-case-for-slow-software", unread: true },
      { id: "au-3", kind: "subscribers", minutesAgo: 60 * 6, action: "3 new subscribers joined this week. Say hi in your next post.", href: "/about" },
      { id: "au-4", kind: "comment", minutesAgo: 60 * 26, actor: dax, action: "commented on", target: "Type that breathes",
        quote: "65 characters changed my life, unironically.", href: "/p/type-that-breathes" },
      { id: "au-5", kind: "milestone", minutesAgo: 60 * 24 * 3, action: "passed 4,000 reads, your most read article yet.", target: "Type that breathes",
        href: "/p/type-that-breathes" },
    ];
  }

  return [
    { id: "rd-1", kind: "article", minutesAgo: 52, actor: mara, action: "published a new article", target: "The case for slow software",
      href: "/p/the-case-for-slow-software", unread: true },
    { id: "rd-2", kind: "reply", minutesAgo: 140, actor: rowan, action: "replied to your comment on", target: "The case for slow software",
      quote: "Same here. I printed the undo section and stuck it above my desk.", href: "/p/the-case-for-slow-software", unread: true },
    { id: "rd-3", kind: "like", minutesAgo: 60 * 5, actor: mira, action: "and 4 others liked your comment on", target: "Type that breathes",
      href: "/p/type-that-breathes", unread: true },
    { id: "rd-5", kind: "note", minutesAgo: 60 * 26, actor: mara, action: "shared a quick note",
      quote: "Shipped bookmarks today. Save anything worth a second read, and it keeps your place.", href: "/n/n1" },
    { id: "rd-6", kind: "reply", minutesAgo: 60 * 24 * 3, actor: kenji, action: "replied to your comment on", target: "Notes from a small studio",
      quote: "No-meeting Fridays are underrated. We tried it too.", href: "/p/notes-from-a-small-studio" },
    { id: "rd-7", kind: "article", minutesAgo: 60 * 24 * 6, actor: mara, action: "published a new article", target: "Write every day (badly)",
      href: "/p/write-every-day-badly" },
  ];
}

/** "now", "5m", "3h", "2d", "1w" (same terse style as the feed's post times). */
export function formatAge(minutes: number) {
  if (minutes < 1) return "now";
  if (minutes < 60) return `${Math.floor(minutes)}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / (60 * 24))}d`;
  return `${Math.floor(minutes / (60 * 24 * 7))}w`;
}
