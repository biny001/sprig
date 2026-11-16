"use client";

import { useSyncExternalStore } from "react";

// Full note timestamp ("Nov 15, 2026 · 2:40 PM"). The server/hydration snapshot formats in UTC so the static HTML is
// deterministic; right after hydration the client switches to the reader's own time zone (no mismatch warning).
const noopSubscribe = () => () => {};

function format(iso: string, timeZone?: string) {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone }).format(d);
  return { date, time };
}

export function NoteTimestamp({ iso, className }: { iso: string; className?: string }) {
  const local = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const { date, time } = format(iso, local ? undefined : "UTC");
  return (
    <time dateTime={iso} className={className} title={new Date(iso).toUTCString()}>
      {date}
      <span aria-hidden="true" className="mx-1.5">
        ·
      </span>
      <span className="sr-only">at </span>
      {time}
    </time>
  );
}
