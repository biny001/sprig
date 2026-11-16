"use client";

import Link from "next/link";
import { BookmarkButton, ShareButton } from "@/components/feed/post-actions";
import { useReadProgress } from "@/lib/blog/client-state";
import type { Article } from "@/lib/blog/types";
import { useViewer } from "@/lib/viewer-context";

/**
 * Hero story card footer: the read button (picks up where a signed-in reader left off), bookmark + share, and a
 * thin progress line along the card's bottom edge (the card is the positioned parent).
 */
export function HeroActions({ article }: { article: Article }) {
  const { role, ready } = useViewer();
  const progress = useReadProgress();
  const pct = ready && role !== "guest" ? progress.get(article.slug) : 0;
  const partial = pct > 0 && pct < 100;
  const href = `/p/${article.slug}`;

  return (
    <>
      <div className="mt-6 flex items-center gap-1.5 sm:mt-7">
        <Link
          href={href}
          className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-primary px-5 text-[15px] font-extrabold tracking-tight text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] outline-none transition-all hover:brightness-105 focus-visible:ring-2 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none sm:px-6"
        >
          {pct >= 100 ? "Read again" : partial ? "Continue reading" : "Read the story"}
        </Link>
        {partial ? <span className="ml-2 text-[13px] font-semibold text-muted-foreground tabular-nums">{pct}% read</span> : null}
        <span className="flex-1" />
        <BookmarkButton postId={article.id} />
        <ShareButton path={href} title={article.title} />
      </div>
      {partial ? (
        <span aria-hidden="true" className="absolute inset-x-8 bottom-0 h-[3px] overflow-hidden rounded-full bg-border">
          <span className="block h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </span>
      ) : null}
    </>
  );
}
