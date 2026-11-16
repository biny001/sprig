// Date + number formatting for feed cards and list pages.
// Dates format in UTC with a fixed locale so server and client render the same text (no hydration drift).
import type { Post } from "@/lib/blog/types";

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthYear = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

/** "Nov 15" */
export const formatShortDate = (iso: string) => shortDate.format(new Date(iso));

/** "November 2026" */
export const formatMonth = (iso: string) => monthYear.format(new Date(iso));

/** Compact age like the card header: "now", "12m", "2h", "3d", then "Nov 2". */
export function formatAgo(iso: string, nowMs: number) {
  const mins = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 60_000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  return formatShortDate(iso);
}

/** 990 -> "990", 3120 -> "3.1k", 12000 -> "12k". */
export function formatCount(n: number) {
  if (n < 1000) return String(n);
  const k = n / 1000;
  return `${k >= 10 ? Math.round(k) : Math.round(k * 10) / 10}k`;
}

export type DaySection<T> = { label: string; posts: T[] };

/** Groups newest-first posts by calendar month ("November 2026"). */
export function groupByMonth<T extends Pick<Post, "publishedAt">>(posts: T[]): DaySection<T>[] {
  const sections: DaySection<T>[] = [];
  for (const post of posts) {
    const label = formatMonth(post.publishedAt);
    const last = sections[sections.length - 1];
    if (last && last.label === label) last.posts.push(post);
    else sections.push({ label, posts: [post] });
  }
  return sections;
}

