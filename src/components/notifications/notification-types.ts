// Shapes shared by the notification list, the bell badge and the mark-read server actions. Pure module (no React, no
// Supabase) so server and client code can both import it.

export type NotificationKind = "article" | "note" | "reply" | "comment" | "like" | "subscribers" | "milestone";

/** One row of the notifications list, whether it came from the mock data or from Supabase. */
export type NotificationItem = {
  id: string;
  kind: NotificationKind;
  /** Age in minutes, measured when the row was loaded (the mock keeps it "fresh" whenever it is viewed). */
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

/** What the mark-read server actions return. `error` is plain language, safe to show as is. */
export type MarkReadResult = { ok: true } | { ok: false; error: string };

/** The list shows the latest this-many rows; the bell badge counts every unread row. */
export const NOTIFICATION_LIST_LIMIT = 50;

/** "now", "5m", "3h", "2d", "1w" (same terse style as the feed's post times). */
export function formatAge(minutes: number) {
  if (minutes < 1) return "now";
  if (minutes < 60) return `${Math.floor(minutes)}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / (60 * 24))}d`;
  return `${Math.floor(minutes / (60 * 24 * 7))}w`;
}

/** Accessible name for the bell: "Notifications", or "3 unread notifications" once there is something to read. */
export function bellLabel(unread: number): string {
  if (unread <= 0) return "Notifications";
  if (unread === 1) return "1 unread notification";
  return unread > 99 ? "99+ unread notifications" : `${unread} unread notifications`;
}
