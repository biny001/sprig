import { cn } from "@/lib/utils";

// Muted fills in the same family as the other initial avatars.
// Order is deliberate: "Guest" hashes to index 4, which gets the warm mauve-brown.
const FILLS = ["#6f7f8e", "#7a8b6c", "#8a6f86", "#8b826b", "#8b6f63", "#6c8a85", "#86706f"];

function fillFor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return FILLS[h % FILLS.length];
}

/** Initial-letter avatar with a hairline ring (after: border, blend-lighten in dark). */
export function UserAvatar({ name, className }: { name: string; className?: string }) {
  const initial = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <span
      data-slot="avatar"
      className={cn(
        "relative flex size-10 shrink-0 select-none rounded-full after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken dark:after:mix-blend-lighten",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="flex size-full items-center justify-center overflow-hidden rounded-full text-[19px] font-medium leading-none text-white"
        style={{ backgroundColor: fillFor(name) }}
      >
        {initial}
      </span>
    </span>
  );
}
