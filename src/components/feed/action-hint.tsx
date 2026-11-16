"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Open/close state for a short-lived hint bubble (auto-hides after `duration`, Escape closes). */
export function useFlash(duration = 2800) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  const close = useCallback(() => {
    window.clearTimeout(timer.current);
    setOpen(false);
  }, []);

  const show = useCallback(() => {
    window.clearTimeout(timer.current);
    setOpen(true);
    timer.current = window.setTimeout(() => setOpen(false), duration);
  }, [duration]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { open, show, close };
}

/** Small popover bubble that sits above an action button (wrap button + hint in a `relative` element). */
export function ActionHint({ open, align = "left", children }: { open: boolean; align?: "left" | "right"; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <span
      role="status"
      className={cn(
        "absolute bottom-full z-20 mb-1.5 flex animate-in items-center gap-2 whitespace-nowrap rounded-xl border border-border bg-popover px-3 py-2 text-[12.5px] font-semibold text-popover-foreground shadow-[0_2px_0_var(--border-shadow)] fade-in slide-in-from-bottom-1 duration-150",
        align === "right" ? "right-0" : "left-0",
      )}
    >
      {children}
    </span>
  );
}
