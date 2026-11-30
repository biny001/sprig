import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import type { Article } from "@/lib/blog/types";
import { formatShortDate } from "./format";
import { PostActions } from "./post-actions";
import { TopicLabel } from "@/components/shell/site-data";
import { PostHeader, TagChips } from "./post-header";
import { ReadProgressTrack } from "./read-progress-track";

/** Card chrome shared by article + note cards. Mobile renders flat, sm+ renders as a ledge card. */
export const postCardClass =
  "group relative select-none overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm [-webkit-touch-callout:none] sm:select-auto sm:rounded-2xl sm:border-border sm:shadow-[0_2px_0_var(--border-shadow)] max-sm:rounded-none max-sm:border-0 max-sm:bg-background max-sm:shadow-none";

/** Media frame (cover / note image), same box everywhere media appears. */
export const mediaFrameClass =
  "relative block aspect-4/3 w-full overflow-hidden rounded-xl bg-muted/30 sm:aspect-[16/10] sm:max-h-[24rem] sm:rounded-2xl";

/**
 * Article feed card: cover with the bottom overlay (title, topic, reading time, date, progress track),
 * tag chips, excerpt and the actions row. The whole card links to /p/[slug] via a stretched link; nested links and
 * buttons opt back in with `pointer-events-auto`.
 */
export function ArticleCard({ article }: { article: Article }) {
  const href = `/p/${article.slug}`;
  const topic = article.tags[0];
  return (
    <li id={`post-${article.id}`} className={postCardClass}>
      <Link
        href={href}
        aria-label={article.title}
        className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      />
      <div className="pointer-events-none relative z-[1] px-4 pt-4 pb-3.5 sm:px-4 sm:pt-4 sm:pb-3 max-sm:pt-3.5 max-sm:pb-1">
        <PostHeader publishedAt={article.publishedAt} series={article.series} tag={topic} />

        <div className="mt-3">
          <div className={`${mediaFrameClass} transition-opacity group-hover:opacity-[0.97]`}>
            <CoverImage alt="" src={article.cover} fill sizes="(min-width: 640px) 600px, 100vw" className="object-cover transition-opacity duration-300" />
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 p-3.5 text-white">
              <div className="flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="line-clamp-2 text-[24px] leading-[1.1] font-bold tracking-tight text-balance">{article.title}</h3>
                  {topic ? <span className="mt-1 block truncate text-[12.5px] font-medium text-white/80"><TopicLabel slug={topic} /></span> : null}
                </div>
                <div className="shrink-0 text-right text-[12px] leading-snug font-medium text-white/80 tabular-nums">
                  <span className="block">
                    <span className="font-semibold text-white">{article.readingMinutes}</span> min read
                  </span>
                  <time className="block" dateTime={article.publishedAt}>
                    {formatShortDate(article.publishedAt)}
                  </time>
                </div>
              </div>
              <ReadProgressTrack slug={article.slug} />
            </div>
          </div>
          <TagChips tags={article.tags} />
        </div>

        <div className="mt-2">
          <p className="mt-3 line-clamp-2 text-[15px] leading-[1.5] font-normal tracking-normal break-words text-muted-foreground [overflow-wrap:anywhere] sm:mt-3.5">
            {article.excerpt}
          </p>
        </div>
      </div>

      <PostActions post={article} />
    </li>
  );
}
