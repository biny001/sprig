import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { formatShortDate } from "@/components/feed/format";
import { BookmarkButton, LikeButton } from "@/components/feed/post-actions";
import { TopicLabel } from "@/components/shell/site-data";
import type { Article } from "@/lib/blog/types";
import { cn } from "@/lib/utils";
import { CoverProgress } from "./cover-progress";

/**
 * Article card for the home grid: cover, topic + reading time, title, excerpt, date and like/bookmark.
 * `wide` lays it out sideways across both grid columns (used for an odd last card). Below sm every card is a compact
 * row: thumbnail left, no excerpt.
 * The whole card links to the article via a stretched link; the topic + buttons opt back in with pointer-events.
 * No overflow-hidden on the card: the like/bookmark hint bubbles sit above the buttons and must not be clipped.
 */
export function StoryCard({ article, wide = false }: { article: Article; wide?: boolean }) {
  const href = `/p/${article.slug}`;
  const topic = article.tags[0];

  return (
    <li
      className={cn(
        "group relative flex rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)] transition-colors hover:border-foreground/15",
        wide ? "sm:col-span-2" : "sm:flex-col",
      )}
    >
      <Link
        href={href}
        aria-label={article.title}
        className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      />

      <div
        className={cn(
          // Phones: a 96px thumbnail inset on the left (compact list row). sm+: full-bleed cover on top (or left when wide).
          "pointer-events-none relative m-3 mr-0 size-24 shrink-0 overflow-hidden rounded-xl bg-muted sm:m-0 sm:size-auto sm:rounded-none",
          wide
            ? "sm:min-h-56 sm:w-[46%] sm:rounded-l-[calc(var(--radius-2xl)-1px)]"
            : "sm:aspect-[16/10] sm:w-full sm:rounded-t-[calc(var(--radius-2xl)-1px)]",
        )}
      >
        <CoverImage alt="" src={article.cover} fill sizes="(min-width: 1024px) 26rem, (min-width: 640px) 50vw, 96px" className="object-cover transition-opacity duration-300 group-hover:opacity-95" />
        <CoverProgress slug={article.slug} />
      </div>

      <div className={cn("pointer-events-none relative z-[1] flex min-w-0 flex-1 flex-col px-3.5 pt-3 pb-1.5 sm:px-5 sm:pt-[1.125rem] sm:pb-2.5", wide && "sm:justify-center sm:py-6 sm:pl-7")}>
        <div className="flex items-center gap-3 text-[12.5px]">
          {topic ? (
            <Link href={`/t/${topic}`} className="pointer-events-auto font-bold text-primary hover:underline">
              <TopicLabel slug={topic} />
            </Link>
          ) : null}
          <span className="text-muted-foreground">{article.readingMinutes} min read</span>
        </div>
        <h3
          className={cn(
            "mt-1.5 line-clamp-3 text-[17px] leading-[1.22] font-bold tracking-[-0.02em] text-balance text-foreground sm:mt-2 sm:text-[20px] sm:leading-[1.18]",
            wide && "sm:text-[26px] sm:leading-[1.12]",
          )}
        >
          {article.title}
        </h3>
        <p className={cn("mt-2 line-clamp-2 text-[14.5px] leading-[1.55] text-muted-foreground max-sm:hidden", wide && "sm:line-clamp-3 sm:text-[15px]")}>
          {article.excerpt}
        </p>
        <div className={cn("mt-auto flex items-center justify-between pt-1.5 sm:pt-2.5", wide && "sm:mt-4")}>
          <time dateTime={article.publishedAt} className="text-[12.5px] text-muted-foreground tabular-nums">
            {formatShortDate(article.publishedAt)}
          </time>
          <div className="pointer-events-auto -mr-2 flex items-center">
            <LikeButton postId={article.id} count={article.likes} className="h-9 px-2 text-[13px]" />
            <BookmarkButton postId={article.id} />
          </div>
        </div>
      </div>
    </li>
  );
}
