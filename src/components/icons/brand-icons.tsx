// SHARED, ORIGINAL Sprig icons: like + author badge.
// 24px grid, rounded stroke like the rest of the icon set. Agents may refine the drawing but must keep the exports.
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { filled?: boolean };

/** Like: a leaf-shaped heart (sprig motif). `filled` = liked. */
export function LikeIcon({ filled = false, ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} fill="none" aria-hidden="true" {...props}>
      <path
        d="M12 20.5c-.3 0-.6-.1-.8-.3C6.9 16.6 3.5 13.6 3.5 9.6 3.5 6.8 5.6 4.5 8.3 4.5c1.5 0 2.8.7 3.7 1.9.9-1.2 2.2-1.9 3.7-1.9 2.7 0 4.8 2.3 4.8 5.1 0 4-3.4 7-7.7 10.6-.2.2-.5.3-.8.3Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <path d="M12 9.5v5.5M12 12.2l2-1.7" stroke={filled ? "var(--card, #fff)" : "currentColor"} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Author badge shown next to the blog owner's name (replaces the verified rosette). */
export function AuthorBadge(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} fill="none" aria-label="Author" role="img" {...props}>
      <path d="M8 1.2c3.6 0 6.8 2.6 6.8 6.5 0 3.7-3 7-6.8 7-3.9 0-6.8-3.3-6.8-7 0-3.9 3.2-6.5 6.8-6.5Z" fill="var(--primary)" />
      <path d="M5.2 8.3 7.2 10.2 10.9 6.2" stroke="var(--primary-foreground)" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
