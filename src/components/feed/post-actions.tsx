"use client";

import { Bookmark } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { LikeIcon } from "@/components/icons/brand-icons";
import { CommentIcon, ShareIcon, ViewsIcon } from "@/components/icons/feed-icons";
import { isLocalNote, noteTitle, postHref } from "@/components/note/links";
import { loginHref, readerSignInEnabled } from "@/lib/auth";
import { useBookmarks, useLikes } from "@/lib/blog/client-state";
import type { Post } from "@/lib/blog/types";
import { cn } from "@/lib/utils";
import { useViewer } from "@/lib/viewer-context";
import { ActionHint, useFlash } from "./action-hint";
import { formatCount } from "./format";

// SHARED post actions (feed cards + article page). Likes/bookmarks come from client-state (Postgres once Supabase is
// configured, localStorage before that); guests get a small "sign in" bubble instead of toggling. Readers can only sign
// in with Google, so when that is off (see readerSignInEnabled) there is nothing to offer: no bubble, and the buttons go inert.

const iconButton =
  "inline-flex h-10 w-10 cursor-pointer touch-manipulation items-center justify-center rounded-xl text-muted-foreground transition-[color,background-color,opacity] [-webkit-tap-highlight-color:transparent] hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:opacity-60 sm:h-9 sm:w-9 sm:active:scale-95 sm:active:opacity-100";

function SignInHint({ open, action, align }: { open: boolean; action: string; align?: "left" | "right" }) {
  const pathname = usePathname();
  return (
    <ActionHint open={open} align={align}>
      <span>Sign in to {action}</span>
      <Link href={loginHref(pathname)} className="text-primary hover:underline">
        Sign in
      </Link>
    </ActionHint>
  );
}

/** Like toggle with count. `count` is the number on the page; the hook adjusts it for the viewer's own like. */
export function LikeButton({ postId, count, className }: { postId: string; count: number; className?: string }) {
  const { role, ready } = useViewer();
  const likes = useLikes();
  const hint = useFlash();
  const [bounce, setBounce] = useState(false);
  const liked = role !== "guest" && likes.has(postId);
  const total = role === "guest" ? count : likes.count(postId, count);
  const inert = ready && role === "guest" && !readerSignInEnabled();

  const onClick = () => {
    if (!ready) return; // the session is still resolving: not a guest yet
    if (role === "guest") return inert ? undefined : hint.show();
    if (!liked) setBounce(true);
    void likes.toggle(postId);
  };

  return (
    <span className="relative">
      <button
        type="button"
        data-no-haptic="true"
        aria-pressed={liked}
        aria-label={`Like, ${total} likes`}
        aria-disabled={inert || undefined}
        onClick={onClick}
        className={cn(
          "group/like inline-flex h-10 min-w-11 cursor-pointer touch-manipulation select-none items-center gap-1.5 rounded-full px-2.5 text-[14px] font-bold tabular-nums transition-[color,transform] duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-90 max-sm:text-[14px]",
          liked ? "text-primary" : "text-muted-foreground hover:text-foreground",
          inert && "cursor-default hover:text-muted-foreground active:scale-100",
          className,
        )}
      >
        <span className={cn("grid place-items-center", bounce && "animate-tab-bounce")} onAnimationEnd={() => setBounce(false)}>
          <LikeIcon filled={liked} className="h-[22px] w-[22px] transition-colors duration-150" />
        </span>
        <span className="inline-block">{formatCount(total)}</span>
      </button>
      <SignInHint open={hint.open} action="like" />
    </span>
  );
}

/** Comment count. Links to the post's comments when `href` is given (composer notes have no page: plain count). */
export function CommentButton({ count, href }: { count: number; href?: string }) {
  const className =
    "inline-flex h-10 touch-manipulation items-center gap-2 rounded-xl px-3 text-[14px] font-bold text-muted-foreground tabular-nums transition-[color,background-color,opacity] [-webkit-tap-highlight-color:transparent] sm:h-9 sm:text-[13.5px]";
  const content = (
    <>
      <CommentIcon className="h-5 w-5 shrink-0 sm:h-[18px] sm:w-[18px]" />
      {count > 0 ? formatCount(count) : href ? "Comment" : 0}
    </>
  );
  if (!href) {
    return (
      <span className={className} title={`${count} comments`}>
        {content}
      </span>
    );
  }
  return (
    <Link
      href={href}
      aria-label={`${count} comments`}
      className={cn(
        className,
        "cursor-pointer hover:bg-muted/60 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-primary active:opacity-60 sm:active:scale-95 sm:active:opacity-100",
      )}
    >
      {content}
    </Link>
  );
}

export function ViewCount({ views }: { views: number }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 text-[13.5px] font-semibold text-muted-foreground/80 tabular-nums sm:text-[12.5px]" title={`${views} views`}>
      <ViewsIcon className="h-[18px] w-[18px] shrink-0 sm:h-4 sm:w-4" />
      {formatCount(views)}
    </span>
  );
}

/** Bookmark toggle (saved posts show on /bookmarks). */
export function BookmarkButton({ postId, className }: { postId: string; className?: string }) {
  const { role, ready } = useViewer();
  const bookmarks = useBookmarks();
  const guestHint = useFlash();
  const savedHint = useFlash(2200);
  const saved = role !== "guest" && bookmarks.has(postId);
  const inert = ready && role === "guest" && !readerSignInEnabled();

  const onClick = () => {
    if (!ready) return;
    if (role === "guest") return inert ? undefined : guestHint.show();
    if (saved) savedHint.close();
    else savedHint.show();
    // A refused save is rolled back by the hook (with a toast): take the "Saved" bubble down with it.
    void bookmarks.toggle(postId).then((ok) => {
      if (!ok) savedHint.close();
    });
  };

  return (
    <span className="relative">
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? "Remove bookmark" : "Bookmark"}
        title={saved ? "Saved" : "Bookmark"}
        aria-disabled={inert || undefined}
        onClick={onClick}
        className={cn(
          iconButton,
          saved && "text-primary hover:text-primary",
          inert && "cursor-default opacity-50 hover:bg-transparent hover:text-muted-foreground active:opacity-50 sm:active:scale-100",
          className,
        )}
      >
        <Bookmark className="h-5 w-5 sm:h-[18px] sm:w-[18px]" strokeWidth={2.1} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      <SignInHint open={guestHint.open} action="save posts" align="right" />
      <ActionHint open={savedHint.open} align="right">
        <span>Saved to bookmarks</span>
        <Link href="/bookmarks" className="text-primary hover:underline">
          View
        </Link>
      </ActionHint>
    </span>
  );
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Insecure origins (LAN preview) have no async clipboard: fall back to a hidden textarea.
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.cssText = "position:fixed;opacity:0;pointer-events:none";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  }
}

/** Native share sheet on touch devices, copy-link everywhere else. `path` is site-relative ("/p/slug"). */
export function ShareButton({ path, title, className }: { path: string; title: string; className?: string }) {
  const hint = useFlash(2000);
  const [message, setMessage] = useState("Link copied");

  const onClick = async () => {
    const url = new URL(path, window.location.origin).href;
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    setMessage((await copyText(url)) ? "Link copied" : "Couldn't copy the link");
    hint.show();
  };

  return (
    <span className="relative">
      <button type="button" aria-label="Share post" title="Share" onClick={onClick} className={cn(iconButton, className)}>
        <ShareIcon className="h-5 w-5 sm:h-[18px] sm:w-[18px]" />
      </button>
      <ActionHint open={hint.open} align="right">
        {message}
      </ActionHint>
    </span>
  );
}

/** The card footer row: like, comments, views, bookmark, share. */
export function PostActions({ post }: { post: Post }) {
  const isArticle = post.kind === "article";
  // Composer notes have no page yet: share points at their feed anchor, the comment count stays a plain count.
  const hasPage = isArticle || !isLocalNote(post);
  const href = postHref(post);
  return (
    <div className="relative z-[1] flex items-center gap-1 px-2 pb-1.5 sm:border-t sm:border-border/60 sm:px-3 sm:py-2">
      <LikeButton postId={post.id} count={post.likes} />
      <CommentButton count={post.comments} href={hasPage ? `${href}#comments` : undefined} />
      <span className="flex-1" />
      <ViewCount views={post.views} />
      <BookmarkButton postId={post.id} />
      <ShareButton path={href} title={isArticle ? post.title : noteTitle(post.text, 80)} />
    </div>
  );
}
