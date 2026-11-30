"use client";

import { cn } from "@/lib/utils";
import { bellLabel } from "./notification-types";
import { useUnreadCount } from "./notifications-store";

/**
 * What the bell needs: the unread `count` (0 for guests, without Supabase, and until the first read resolves, so no badge
 * ever flashes) and its accessible `label` ("Notifications" or "3 unread notifications"). Use the label as the link's
 * aria-label and title, and render <UnreadBadge count={count} /> inside it.
 */
export function useUnreadBadge() {
  const count = useUnreadCount();
  return { count, label: bellLabel(count) };
}

/**
 * Count pill for a bell. Absolutely positioned: put it inside a `relative` button. Decorative: the number is announced
 * through the link's own label (see useUnreadBadge), so it is hidden from assistive tech to avoid reading it twice.
 */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute right-0 top-0 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-extrabold leading-none tabular-nums text-primary-foreground ring-2 ring-background",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
