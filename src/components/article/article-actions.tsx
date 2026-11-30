"use client";

import { useEffect, useRef, useState } from "react";
import { BookmarkButton, CommentButton, LikeButton, ShareButton } from "@/components/feed/post-actions";
import { cn } from "@/lib/utils";
import { ViewTracker } from "./view-tracker";

/**
 * Article action row, built from the shared feed actions (like / comments / bookmark / share, guest sign-in hints
 * included). Floats at the bottom of the viewport while the article is on screen, then settles between hairlines at its end.
 * Also counts the page view (once per post per browser session; invisible, and silent on failure).
 */
export function ArticleActions({ postId, slug, likes, comments, title }: { postId: string; slug: string; likes: number; comments: number; title: string }) {
  const [stuck, setStuck] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Stuck = the bar is being held above its natural spot at the end of the card.
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const bar = barRef.current?.getBoundingClientRect();
      const end = endRef.current?.getBoundingClientRect();
      if (bar && end) setStuck(end.top > bar.bottom + 1);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <>
      <ViewTracker postId={postId} />
      <div
        ref={barRef}
        className={cn(
          "sticky bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 transition-[margin,border-radius,background-color,box-shadow,border-color] duration-200 md:bottom-4",
          stuck
            ? "-mx-2 rounded-2xl border border-border bg-background/85 shadow-[0_2px_0_var(--border-shadow),0_10px_28px_-14px_rgba(0,0,0,0.45)] backdrop-blur-xl backdrop-saturate-150 sm:-mx-3 sm:bg-card/90"
            : "border-y border-border/60 bg-transparent",
        )}
      >
        <div className={cn("flex items-center gap-1 py-1.5 sm:py-2", stuck ? "px-2 sm:px-3" : "-mx-2.5")}>
          <LikeButton postId={postId} count={likes} />
          <CommentButton count={comments} href="#comments" />
          <span className="flex-1" />
          <BookmarkButton postId={postId} />
          <ShareButton path={`/p/${slug}`} title={title} />
        </div>
      </div>
      <div ref={endRef} aria-hidden="true" />
    </>
  );
}
