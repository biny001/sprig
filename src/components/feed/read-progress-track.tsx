"use client";

import { useReadProgress } from "@/lib/blog/client-state";
import { useViewer } from "@/lib/viewer-context";

/** Thin overlay track = the viewer's reading progress for this article. Hidden for guests and unread (0%). */
export function ReadProgressTrack({ slug }: { slug: string }) {
  const { role } = useViewer();
  const progress = useReadProgress();
  const pct = role === "guest" ? 0 : progress.get(slug);
  if (!pct) return null;
  return (
    <span
      role="progressbar"
      aria-label="Reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="relative mt-2.5 block h-1 w-full rounded-full bg-white/25"
    >
      <span className="absolute top-0 left-0 h-1 rounded-full bg-white" style={{ width: `${pct}%` }} />
    </span>
  );
}
