"use client";

import { useEffect } from "react";
import { recordView } from "@/lib/blog/actions-reader";
import { isSupabaseConfigured } from "@/lib/supabase/env";

const SEEN_KEY = "sprig:viewed";
const SEEN_MAX = 200;

/** True the first time a post is seen in this browser session. Marks it before the call, so a failed call is not retried. */
function firstViewThisSession(postId: string): boolean {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? "[]");
    const seen = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
    if (seen.includes(postId)) return false;
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen, postId].slice(-SEEN_MAX)));
    return true;
  } catch {
    // Storage blocked: count nothing rather than inflate the number on every render.
    return false;
  }
}

/** Renders nothing. Counts one view per post per browser session (the database has no de-duplication). Failures are silent. */
export function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    if (!isSupabaseConfigured() || !firstViewThisSession(postId)) return;
    recordView(postId).catch(() => {});
  }, [postId]);
  return null;
}
