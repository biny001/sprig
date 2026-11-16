import { SprigMark } from "@/components/icons/shell-icons";
import { cn } from "@/lib/utils";

/**
 * "sprig" wordmark sitting in the logo slot: 22px tall on desktop, 14px in the mobile app bar.
 * Letters are brand green in light mode and white in dark.
 */
export function Wordmark({ size = "lg", className }: { size?: "lg" | "sm"; className?: string }) {
  const lg = size === "lg";
  return (
    <span className={cn("flex shrink-0 select-none items-center", lg ? "h-[22px] gap-[7px]" : "h-[14px] gap-[5px]", className)}>
      <SprigMark className={lg ? "h-[22px] w-[22px]" : "h-[14px] w-[14px]"} />
      <span
        className={cn(
          "font-sans font-extrabold lowercase leading-none text-brand dark:text-white",
          lg ? "-mt-[4px] text-[30px] tracking-[-0.045em]" : "-mt-[2px] text-[19px] tracking-[-0.045em]",
        )}
      >
        sprig
      </span>
    </span>
  );
}
