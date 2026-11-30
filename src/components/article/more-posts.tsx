// End-of-article navigation: "More from {author}" compact list + previous/next cards.
import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight } from "lucide-react";
import type { Article } from "@/lib/blog/types";
import { getAuthor } from "@/lib/blog/data";
import { cn } from "@/lib/utils";
import { formatDate } from "./format";

export async function MoreFromAuthor({ articles }: { articles: Article[] }) {
  if (!articles.length) return null;
  const author = await getAuthor();
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-[0_2px_0_var(--border-shadow)]">
      <div className="flex items-center gap-2 px-4 pt-3.5">
        <p className="min-w-0 flex-1 truncate text-[14.5px] leading-tight font-semibold tracking-tight text-foreground">More from {author.name}</p>
        <Link
          href="/archive"
          className="inline-flex h-7 shrink-0 items-center gap-0.5 pl-2.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          See all
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        </Link>
      </div>
      <ul className="space-y-0.5 px-2 pt-2 pb-2">
        {articles.map((a) => (
          <li key={a.id}>
            <Link href={`/p/${a.slug}`} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/60">
              <span className="relative h-14 w-[4.75rem] shrink-0 overflow-hidden rounded-xl bg-muted/30">
                <CoverImage alt="" src={a.cover} fill sizes="76px" className="object-cover" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[14px] leading-[19px] font-semibold tracking-[-0.01em] text-foreground">{a.title}</span>
                <span className="mt-1 block truncate text-[11.5px] text-muted-foreground tabular-nums">
                  {formatDate(a.publishedAt)} · {a.readingMinutes} min read
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" strokeWidth={2.2} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** `prev` = the older article, `next` = the newer one. */
export function PrevNext({ prev, next }: { prev: Article | null; next: Article | null }) {
  if (!prev && !next) return null;
  return (
    <nav aria-label="More articles" className={cn("grid gap-3", prev && next ? "grid-cols-2" : "grid-cols-1")}>
      {prev ? <PrevNextCard article={prev} dir="prev" /> : null}
      {next ? <PrevNextCard article={next} dir="next" /> : null}
    </nav>
  );
}

function PrevNextCard({ article, dir }: { article: Article; dir: "prev" | "next" }) {
  const next = dir === "next";
  return (
    <Link
      href={`/p/${article.slug}`}
      rel={dir}
      className={cn(
        "group flex min-w-0 flex-col rounded-2xl border border-border bg-card px-3.5 py-3 shadow-[0_2px_0_var(--border-shadow)] transition-[border-color,transform,box-shadow] hover:border-foreground/15 active:translate-y-0.5 active:shadow-none",
        next && "items-end text-right",
      )}
    >
      <span className="inline-flex items-center gap-1 text-[10.5px] font-bold tracking-[0.16em] text-muted-foreground uppercase">
        {next ? null : <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" strokeWidth={2.6} aria-hidden="true" />}
        {next ? "Next" : "Previous"}
        {next ? <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" strokeWidth={2.6} aria-hidden="true" /> : null}
      </span>
      <span className="mt-1.5 line-clamp-2 text-[14px] leading-[19px] font-semibold tracking-[-0.01em] text-foreground">{article.title}</span>
    </Link>
  );
}
