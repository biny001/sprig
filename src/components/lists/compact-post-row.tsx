import Link from "next/link";
import { formatShortDate } from "@/components/feed/format";
import { postHref } from "@/components/note/links";
import type { Post } from "@/lib/blog/types";
import { cn } from "@/lib/utils";

export function KindPill({ kind }: { kind: Post["kind"] }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[10.5px] font-bold tracking-[0.04em] uppercase",
        kind === "article" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
      )}
    >
      {kind === "article" ? "Article" : "Note"}
    </span>
  );
}

/** Archive row: date, title (or note text), kind pill, reading time. */
export function CompactPostRow({ post }: { post: Post }) {
  const isArticle = post.kind === "article";
  return (
    <li>
      <Link href={postHref(post)} className="group flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-muted/50 sm:px-4">
        <time dateTime={post.publishedAt} className="w-11 shrink-0 text-[12px] font-semibold text-muted-foreground tabular-nums">
          {formatShortDate(post.publishedAt)}
        </time>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-[13.5px] tracking-tight",
            isArticle ? "font-semibold text-foreground" : "font-normal text-foreground/85",
          )}
        >
          {isArticle ? post.title : post.text}
        </span>
        <KindPill kind={post.kind} />
        <span className="w-12 shrink-0 text-right text-[12px] font-semibold text-muted-foreground tabular-nums">
          {isArticle ? `${post.readingMinutes} min` : "<1 min"}
        </span>
      </Link>
    </li>
  );
}

/** Ledge card holding divided compact rows. */
export function CompactPostList({ posts }: { posts: Post[] }) {
  return (
    <ul className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]">
      {posts.map((post) => (
        <CompactPostRow key={post.id} post={post} />
      ))}
    </ul>
  );
}
