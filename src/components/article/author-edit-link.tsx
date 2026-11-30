"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useViewer } from "@/lib/viewer-context";

/**
 * "Edit article": a shortcut from a published article to its editor (/write/[id], where publishing, unpublishing and
 * deleting live too). Renders nothing for guests and readers. It is absolutely positioned in the gap above the title,
 * so it appears for the author without moving the page. Nothing in the local demo (the editor needs a database).
 */
export function AuthorEditLink({ postId }: { postId: string }) {
  const { role, ready } = useViewer();
  if (!isSupabaseConfigured() || !ready || role !== "author") return null;
  return (
    <Link
      href={`/write/${postId}`}
      className="absolute -top-8 right-0 inline-flex h-7 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[12.5px] font-bold text-foreground shadow-[0_2px_0_var(--border-shadow)] transition-[border-color,transform,box-shadow] hover:border-foreground/15 active:translate-y-0.5 active:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <Pencil className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
      Edit article
    </Link>
  );
}
