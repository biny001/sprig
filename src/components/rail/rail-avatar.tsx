import { cn } from "@/lib/utils";

// Locally generated avatar (gradient + initials). Never real photos.
function hash(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/** `label` overrides the generated initials (e.g. the author's single initial). */
export function RailAvatar({ name, label, className }: { name: string; label?: string; className?: string }) {
  const h = hash(name);
  const hue = h % 360;
  const hue2 = (hue + 40 + (h % 60)) % 360;
  return (
    <span
      data-slot="avatar"
      className={cn(
        "relative flex size-8 shrink-0 select-none rounded-full after:absolute after:inset-0 after:rounded-full after:border after:border-border after:mix-blend-darken dark:after:mix-blend-lighten",
        className,
      )}
    >
      <span
        aria-hidden
        className="flex size-full items-center justify-center rounded-full text-[11px] font-semibold tracking-tight text-white/95"
        style={{ background: `linear-gradient(135deg, hsl(${hue} 62% 58%), hsl(${hue2} 58% 36%))` }}
      >
        {label ?? initials(name)}
      </span>
    </span>
  );
}
