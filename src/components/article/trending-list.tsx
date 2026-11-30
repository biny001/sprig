import Link from "next/link";
import { TopicLabel } from "@/components/shell/site-data";
import type { Article } from "@/lib/blog/types";
import { cn } from "@/lib/utils";

/**
 * Trending articles, most read first. With `related`, articles that share a topic with it come first (minus itself),
 * so an article page leads with its own category. Ranked, so the rank numbers carry meaning.
 */
export function pickTrending(all: Article[], { related, limit = 4 }: { related?: Article; limit?: number } = {}) {
  const shares = (a: Article) => (related ? a.tags.some((t) => related.tags.includes(t)) : false);
  return all
    .filter((a) => a.id !== related?.id)
    .sort((a, b) => Number(shares(b)) - Number(shares(a)) || b.views - a.views)
    .slice(0, limit);
}

/** Compact ranked list: number, topic, title, reading time. Fits a ~15rem rail. `section` = home-size heading. */
export function TrendingList({ articles, size = "rail", className }: { articles: Article[]; size?: "rail" | "section"; className?: string }) {
  if (!articles.length) return null;
  return (
    <section aria-labelledby="trending-heading" className={className}>
      <h2
        id="trending-heading"
        className={cn("font-bold text-foreground", size === "section" ? "text-[20px] leading-7 tracking-[-0.02em]" : "text-[15px] leading-6 tracking-[-0.01em]")}
      >
        Trending
      </h2>
      <ol className="mt-3 space-y-4">
        {articles.map((a, i) => (
          <li key={a.id} className="flex gap-3">
            <span aria-hidden="true" className="w-5 shrink-0 text-[20px] leading-6 font-bold text-muted-foreground/45 tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0">
              {a.tags[0] ? (
                <Link href={`/t/${a.tags[0]}`} className="text-[12px] leading-4 font-bold text-primary hover:underline">
                  <TopicLabel slug={a.tags[0]} />
                </Link>
              ) : null}
              <Link
                href={`/p/${a.slug}`}
                className={cn("block text-[14.5px] leading-[1.3] font-bold tracking-[-0.01em] text-balance text-foreground hover:underline", a.tags[0] && "mt-0.5")}
              >
                {a.title}
              </Link>
              <span className="mt-1 block text-[12px] text-muted-foreground">{a.readingMinutes} min read</span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
