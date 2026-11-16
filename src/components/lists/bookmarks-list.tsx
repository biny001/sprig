"use client";

import { Bookmark, LogIn } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { PostList, SectionLabel } from "@/components/feed/post-card";
import { ghostPillClass, primaryPillClass, SoftPillLink, StateCard } from "@/components/feed/state-card";
import { useBookmarks } from "@/lib/blog/client-state";
import type { Post } from "@/lib/blog/types";
import { useViewer } from "@/lib/viewer-context";

/** The viewer's saved posts (client state), an empty state, or a sign-in prompt for guests. */
export function BookmarksList({ posts }: { posts: Post[] }) {
  const { role } = useViewer();
  const bookmarks = useBookmarks();
  // Bookmarks and the preview role are both client-only: render after mount so readers never flash the guest prompt.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) return <div className="min-h-48" aria-busy="true" />;

  if (role === "guest") {
    return (
      <StateCard
        icon={<LogIn className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />}
        title="Sign in to keep bookmarks"
        body="Save articles and notes to read later. Your list follows you to every device."
      >
        <Link href="/login" className={ghostPillClass}>
          Sign in
        </Link>
        <Link href="/signup" className={primaryPillClass}>
          Join free
        </Link>
      </StateCard>
    );
  }

  const saved = posts.filter((p) => bookmarks.has(p.id));
  if (!saved.length) {
    return (
      <StateCard
        tone="muted"
        icon={<Bookmark className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />}
        title="No bookmarks yet"
        body="Tap the bookmark on any post and it will wait for you here."
      >
        <SoftPillLink href="/">Browse the feed</SoftPillLink>
      </StateCard>
    );
  }

  return (
    <section className="pt-2">
      <SectionLabel>
        {saved.length} saved {saved.length === 1 ? "post" : "posts"}
      </SectionLabel>
      <PostList posts={saved} />
    </section>
  );
}
