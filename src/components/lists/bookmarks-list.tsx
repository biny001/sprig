"use client";

import { Bookmark, LogIn, RefreshCw } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PostList, SectionLabel } from "@/components/feed/post-card";
import { primaryPillClass, softPillClass, SoftPillLink, StateCard } from "@/components/feed/state-card";
import { loginHref, readerSignInEnabled } from "@/lib/auth";
import { useBookmarks } from "@/lib/blog/client-state";
import type { Post } from "@/lib/blog/types";
import { useViewer } from "@/lib/viewer-context";

/**
 * The viewer's saved posts, an empty state, or a sign-in prompt for guests. `posts` is the public, published-only list
 * (static page); the viewer's bookmark ids (Postgres, or localStorage in preview mode) pick from it, so an unpublished
 * or deleted post can never show up here.
 */
export function BookmarksList({ posts }: { posts: Post[] }) {
  const { role, ready } = useViewer();
  const pathname = usePathname();
  const bookmarks = useBookmarks();
  // Bookmarks and the session are both client-only: render after mount so readers never flash the guest prompt.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted || !ready) return <div className="min-h-48" aria-busy="true" />;

  if (role === "guest") {
    // Readers can only sign in with Google: without it, do not pitch a reading list, just point the author at sign-in.
    const readers = readerSignInEnabled();
    return (
      <StateCard
        icon={<LogIn className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />}
        title={readers ? "Sign in to keep bookmarks" : "Sign in to see your bookmarks"}
        body={readers ? "Save articles and notes to read later. Your list follows you to every device." : "Posts you save appear here."}
      >
        <Link href={loginHref(pathname)} className={primaryPillClass}>
          Sign in
        </Link>
      </StateCard>
    );
  }

  if (bookmarks.failed) {
    return (
      <StateCard
        tone="muted"
        icon={<Bookmark className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />}
        title="Couldn't load your bookmarks"
        body="Check your connection, then try again."
      >
        <button type="button" onClick={bookmarks.reload} className={softPillClass}>
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
          Try again
        </button>
      </StateCard>
    );
  }

  // Signed in, list still on its way from the database: hold the space instead of flashing "No bookmarks yet".
  if (!bookmarks.loaded) return <div className="min-h-48" aria-busy="true" />;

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
