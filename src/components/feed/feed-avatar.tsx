"use client";

import { RailAvatar } from "@/components/rail/rail-avatar";
import { useAuthor } from "@/components/shell/site-data";
import { cn } from "@/lib/utils";

// Avatar shell (ring via ::after) with a generated initial instead of a photo.
export function FeedAvatar({ initials, background, className, textClassName }: { initials: string; background: string; className?: string; textClassName?: string }) {
  return (
    <span
      data-slot="avatar"
      className={cn(
        "group/avatar relative flex size-8 shrink-0 select-none rounded-full after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken dark:after:mix-blend-lighten",
        className,
      )}
    >
      <span
        data-slot="avatar-fallback"
        className={cn("flex size-full items-center justify-center overflow-hidden rounded-full text-[15px] font-semibold text-white", textClassName)}
        style={{ background }}
      >
        {initials}
      </span>
    </span>
  );
}

/**
 * The author's initial avatar on post headers + composer. Same name-hashed gradient as the rail's author card
 * (RailAvatar), so the blog owner looks the same everywhere. Size/text via `className` (`[&>span]:text-…`).
 */
export function AuthorAvatar({ className }: { className?: string }) {
  const author = useAuthor();
  return <RailAvatar name={author.name} label={author.initial} className={cn("[&>span]:text-[15px]", className)} />;
}
