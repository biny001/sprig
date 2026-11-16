"use client";

import { useReadProgress } from "@/lib/blog/client-state";
import { useViewer } from "@/lib/viewer-context";

/** Viewer's reading progress as a thin bar along the bottom of a cover. Hidden for guests and unread articles. */
export function CoverProgress({ slug }: { slug: string }) {
  const { role, ready } = useViewer();
  const progress = useReadProgress();
  const pct = ready && role !== "guest" ? progress.get(slug) : 0;
  if (!pct) return null;
  return (
    <span
      role="progressbar"
      aria-label="Reading progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className="absolute inset-x-0 bottom-0 h-1 bg-black/35"
    >
      <span className="block h-full bg-primary" style={{ width: `${pct}%` }} />
    </span>
  );
}
