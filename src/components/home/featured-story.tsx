import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { formatShortDate } from "@/components/feed/format";
import { siteContainerClass } from "@/components/shell/layout-classes";
import { TopicLabel } from "@/components/shell/site-data";
import type { Article } from "@/lib/blog/types";
import { HeroActions } from "./hero-actions";

/**
 * Home hero: the featured (newest) article's cover runs across the screen, and its story card rests on the cover's
 * lower-left edge (aligned with the site container), ledge shadow and all. The card is the readable part; the cover
 * is a second, untabbable link to the article.
 */
export function FeaturedStory({ article }: { article: Article }) {
  const href = `/p/${article.slug}`;
  const topic = article.tags[0];

  return (
    <section aria-labelledby="featured-title">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="group block">
        <div className="relative h-[min(64vw,34rem)] min-h-60 w-full overflow-hidden bg-muted">
          <CoverImage
            alt=""
            src={article.cover}
            fill
            preload
            sizes="100vw"
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300 group-hover:opacity-95 motion-safe:animate-hero-settle"
          />
        </div>
      </Link>

      <div className={siteContainerClass}>
        <div className="relative -mt-16 rounded-3xl border border-border bg-card p-5 pb-6 shadow-[0_2px_0_var(--border-shadow)] motion-safe:animate-hero-rise sm:-mt-20 sm:p-7 md:max-w-[38rem] lg:-mt-40 lg:p-8 lg:pb-9">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px]">
            {topic ? (
              <Link
                href={`/t/${topic}`}
                className="inline-flex h-6 items-center rounded-full bg-primary/12 px-2.5 font-bold text-primary transition-colors hover:bg-primary/20"
              >
                <TopicLabel slug={topic} />
              </Link>
            ) : null}
            {article.series ? <span className="font-semibold text-foreground/80">{article.series}</span> : null}
            <span className="text-muted-foreground">{article.readingMinutes} min read</span>
            <time dateTime={article.publishedAt} className="text-muted-foreground tabular-nums">
              {formatShortDate(article.publishedAt)}
            </time>
          </div>

          <h2
            id="featured-title"
            className="mt-3.5 text-[30px] leading-[1.06] font-bold tracking-[-0.03em] text-balance text-foreground sm:text-[40px] lg:text-[52px] lg:leading-[1.02] lg:tracking-[-0.035em]"
          >
            <Link href={href} className="outline-none hover:underline hover:decoration-2 hover:underline-offset-[6px] focus-visible:underline">
              {article.title}
            </Link>
          </h2>
          <p className="mt-3.5 max-w-[46ch] text-[15.5px] leading-[1.55] text-muted-foreground sm:text-[17px]">{article.excerpt}</p>

          <HeroActions article={article} />
        </div>
      </div>
    </section>
  );
}
