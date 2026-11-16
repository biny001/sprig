"use client";

import { useSyncExternalStore } from "react";
import { formatAgo } from "./format";

// Minute-resolution clock. The server/hydration snapshot is the post's own date, so the static HTML is deterministic;
// the client switches to the real clock right after hydration (useSyncExternalStore re-renders, no mismatch).
const listeners = new Set<() => void>();
let timer: number | undefined;
const nowMinute = () => Math.floor(Date.now() / 60_000) * 60_000;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (timer === undefined) timer = window.setInterval(() => listeners.forEach((l) => l()), 60_000);
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer !== undefined) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}

export function RelativeTime({ iso, className }: { iso: string; className?: string }) {
  const now = useSyncExternalStore(subscribe, nowMinute, () => Date.parse(iso));
  return (
    <time dateTime={iso} className={className} title={new Date(iso).toUTCString()}>
      {formatAgo(iso, now)}
    </time>
  );
}
