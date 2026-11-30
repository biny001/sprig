"use client";
// Article masthead pieces, shared by the article page (a Server Component) and /write's preview (client) so both render
// the same chips, title and byline. A client module so the byline and topic chips can read the real author / topics from
// <SiteDataProvider>; it still server-renders into the page HTML, props are plain strings and numbers.
//   - ArticleCover + ArticleTitleBlock: the article page (full-width cover across the screen, then the title block).
//   - ArticleHeader: the editor preview (cover inside the column, smaller type).
import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { Layers } from "lucide-react";
import { AuthorAvatar } from "@/components/feed/feed-avatar";
import { formatCount } from "@/components/feed/format";
import { AuthorBadge } from "@/components/icons/brand-icons";
import { useAuthor, useTopics } from "@/components/shell/site-data";
import { topicLabelFor } from "@/lib/blog/site-data";
import { cn } from "@/lib/utils";

export type ArticleHeaderProps = {
  title: string;
  excerpt?: string;
  cover?: string | null;
  series?: string;
  tags: string[];
  /** Already formatted ("Nov 15, 2026" or "Draft"). */
  dateLabel: string;
  dateTime?: string;
  readingMinutes: number;
  views?: number;
  /** Render tags as plain chips (used by the editor preview, where links would leave the page). */
  staticTags?: boolean;
};

/** Full-bleed cover across the screen, top of the article page. */
export function ArticleCover({ src }: { src: string }) {
  return (
    <div className="relative h-[min(56vw,32rem)] min-h-56 w-full overflow-hidden bg-muted">
      <CoverImage alt="" src={src} fill preload sizes="100vw" className="object-cover motion-safe:animate-hero-settle" />
    </div>
  );
}

/** Article page title block: series + topics, large title, standfirst and the byline. */
export function ArticleTitleBlock({ title, excerpt, series, tags, dateLabel, dateTime, readingMinutes, views }: Omit<ArticleHeaderProps, "cover" | "staticTags">) {
  return (
    <header>
      <ArticleChips series={series} tags={tags} />
      <h1 className="mt-4 text-[34px] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-foreground sm:text-[44px] lg:text-[48px] lg:leading-[1.05]">
        {title}
      </h1>
      {excerpt ? <p className="mt-4 text-[19px] leading-[1.45] text-pretty text-muted-foreground sm:text-[21px]">{excerpt}</p> : null}
      <ArticleByline dateLabel={dateLabel} dateTime={dateTime} readingMinutes={readingMinutes} views={views} size="lg" className="mt-7" />
    </header>
  );
}

/** Editor preview header: cover in the column, then chips, title, excerpt and byline at card size. */
export function ArticleHeader({ title, excerpt, cover, series, tags, dateLabel, dateTime, readingMinutes, views, staticTags }: ArticleHeaderProps) {
  return (
    <header>
      {cover ? (
        <div className="relative aspect-4/3 w-full overflow-hidden rounded-xl bg-muted/30 sm:aspect-[16/9] sm:rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element -- may be a local upload preview (blob: URL), which next/image cannot optimise */}
          <img alt="" src={cover} className="absolute inset-0 h-full w-full object-cover" />
        </div>
      ) : null}
      <ArticleChips series={series} tags={tags} staticTags={staticTags} className={cover ? "mt-4" : undefined} />
      <h1 className="mt-3 text-[24px] leading-[30px] font-extrabold tracking-[-0.025em] text-balance text-foreground sm:text-[30px] sm:leading-[36px]">
        {title}
      </h1>
      {excerpt ? <p className="mt-2 text-[15.5px] leading-[1.55] text-pretty text-muted-foreground">{excerpt}</p> : null}
      <ArticleByline dateLabel={dateLabel} dateTime={dateTime} readingMinutes={readingMinutes} views={views} className="mt-4" />
    </header>
  );
}

function ArticleChips({ series, tags, staticTags, className }: { series?: string; tags: string[]; staticTags?: boolean; className?: string }) {
  const topics = useTopics();
  const tagList = tags.map((slug) => ({ slug, label: topicLabelFor(topics, slug) }));
  if (!series && !tagList.length) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {series ? (
        <span className="inline-flex h-6 items-center gap-1 rounded-full bg-primary/12 pr-2.5 pl-2 text-[12px] font-bold tracking-tight text-primary">
          <Layers className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
          {series}
        </span>
      ) : null}
      {tagList.map((t) =>
        staticTags ? (
          <span key={t.slug} className="inline-flex h-6 items-center rounded-full bg-muted px-2.5 text-[12px] font-semibold text-muted-foreground">
            {t.label}
          </span>
        ) : (
          <Link
            key={t.slug}
            href={`/t/${t.slug}`}
            className="inline-flex h-6 items-center rounded-full bg-muted px-2.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
          >
            {t.label}
          </Link>
        ),
      )}
    </div>
  );
}

function ArticleByline({
  dateLabel,
  dateTime,
  readingMinutes,
  views,
  size = "sm",
  className,
}: {
  dateLabel: string;
  dateTime?: string;
  readingMinutes: number;
  views?: number;
  size?: "sm" | "lg";
  className?: string;
}) {
  const author = useAuthor();
  const lg = size === "lg";
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Link href="/about" aria-label={author.name} className="shrink-0">
        <AuthorAvatar className={lg ? "h-11 w-11 [&>span]:text-[17px]" : "h-10 w-10 [&>span]:text-[16px]"} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className={cn("flex items-center gap-1.5 truncate font-semibold tracking-[-0.01em] text-foreground", lg ? "text-[15.5px]" : "text-[15px] sm:text-[14.5px]")}>
          <Link href="/about" className="truncate hover:underline">
            {author.name}
          </Link>
          <AuthorBadge className="h-[15px] w-[15px] shrink-0" />
        </p>
        <p className={cn("mt-0.5 flex flex-wrap items-center gap-x-3 text-muted-foreground tabular-nums", lg ? "text-[13.5px]" : "text-[12.5px] sm:text-[12px]")}>
          {dateTime ? <time dateTime={dateTime}>{dateLabel}</time> : <span>{dateLabel}</span>}
          <span>{readingMinutes} min read</span>
          {views !== undefined ? <span title={`${views} views`}>{formatCount(views)} views</span> : null}
        </p>
      </div>
    </div>
  );
}
