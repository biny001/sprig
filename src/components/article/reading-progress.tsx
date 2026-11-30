"use client";

import { useEffect, useState } from "react";
import { useReadProgress } from "@/lib/blog/client-state";

const READING_LINE = 0.6;

/**
 * Thin primary bar pinned to the top of the viewport. Progress = how much of the article body has passed the
 * reading line (60% down the screen); the max is saved per slug so feed cards can show "where you left off".
 * With Supabase configured `postId` is what gets saved for signed-in readers (throttled, forward-only).
 */
export function ReadingProgress({ slug, postId, targetId }: { slug: string; postId: string; targetId: string }) {
  const { set } = useReadProgress();
  const [pct, setPct] = useState(0);

  useEffect(() => {
    let frame = 0;
    let scrolled = false; // a bounce (open + leave) shouldn't count as reading
    const measure = () => {
      frame = 0;
      const el = document.getElementById(targetId);
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const total = rect.height;
      const seen = window.innerHeight * READING_LINE - rect.top;
      const next = total > 0 ? Math.min(100, Math.max(0, (seen / total) * 100)) : 0;
      setPct(next);
      if (scrolled) set(slug, next, postId);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const onScroll = () => {
      scrolled = true;
      schedule();
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", schedule);
    };
  }, [slug, postId, targetId, set]);

  return (
    <div
      role="progressbar"
      aria-label="Reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px]"
    >
      <div
        className="h-full origin-left rounded-r-full bg-primary transition-[transform] duration-150 ease-out"
        style={{ transform: `scaleX(${pct / 100})` }}
      />
    </div>
  );
}
