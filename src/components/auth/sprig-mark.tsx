import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

// Original Sprig mark: a leaf-shaped badge with a two-leaf sprout cut out of it.
// `brand`   = green badge, sprout punched out in the page colour (header slot).
// `inverse` = white badge, green sprout (sits on the green app tile).
export function SprigMark({
  tone = "brand",
  className,
  ...props
}: SVGProps<SVGSVGElement> & { tone?: "brand" | "inverse" }) {
  const badge = tone === "brand" ? "fill-(--brand)" : "fill-[#f4f7f2]";
  const sprout = tone === "brand" ? "fill-white dark:fill-black" : "fill-(--brand)";
  return (
    <svg
      viewBox="0 0 38 32"
      width="38"
      height="32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("block shrink-0 select-none", className)}
      {...props}
    >
      <path className={badge} d="M12 0H34a4 4 0 0 1 4 4V18A14 14 0 0 1 24 32H4a4 4 0 0 1-4-4V12A12 12 0 0 1 12 0Z" />
      <g className={sprout}>
        <rect x="17.6" y="13" width="2.8" height="13" rx="1.4" />
        <path d="M19 14.6C19 9.4 22.4 6.2 28.2 6.2C28.2 11.4 24.8 14.6 19 14.6Z" />
        <path d="M19 17.4C19 13.2 16.1 10.6 10.8 10.6C10.8 14.8 13.7 17.4 19 17.4Z" />
      </g>
    </svg>
  );
}

/** The rounded app-tile with ledge shadow (left carousel panel: 76px, mobile header: 72px). */
export function SprigTile({ size = "lg", className }: { size?: "lg" | "md"; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center bg-(--brand)",
        size === "lg"
          ? "h-[76px] w-[76px] rounded-[22px] shadow-[0_4px_0_color-mix(in_srgb,var(--brand)_65%,black)]"
          : "h-[72px] w-[72px] rounded-[20px] shadow-[0_3px_0_color-mix(in_srgb,var(--brand)_70%,black)]",
        className,
      )}
    >
      <SprigMark tone="inverse" className="h-11 w-auto" />
    </div>
  );
}
