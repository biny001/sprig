import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { BookOpenText, ChevronRight } from "lucide-react";
import type { Article } from "@/lib/blog/types";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

/** Compact list of the newest articles (card + row rhythm of the list cards). */
export function LatestArticles({ articles }: { articles: Article[] }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-[0_2px_0_var(--border-shadow)]">
      <div className="flex items-center gap-2 px-3.5 pt-3.5">
        <BookOpenText className="h-5 w-5 shrink-0 text-primary" strokeWidth={2} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[14.5px] font-semibold leading-tight tracking-tight text-foreground">Latest articles</h2>
          <p className="mt-0.5 text-[11.5px] leading-tight text-muted-foreground">Newest first</p>
        </div>
        <Link
          href="/archive"
          className="inline-flex h-7 items-center gap-0.5 pl-2.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          See all
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} />
        </Link>
      </div>
      <ul className="space-y-0.5 px-2 pb-2 pt-2.5">
        {articles.map((a) => (
          <li key={a.id}>
            <Link href={`/p/${a.slug}`} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/60">
              <span className="relative h-12 w-[72px] shrink-0 overflow-hidden rounded-[10px] bg-muted ring-1 ring-border ring-inset">
                <CoverImage src={a.cover} alt="" fill sizes="72px" className="object-cover transition-transform duration-300 group-hover:scale-105" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-semibold tracking-tight text-foreground">{a.title}</span>
                <span className="mt-0.5 block truncate text-[12px] text-muted-foreground">
                  {dateFormat.format(new Date(a.publishedAt))} · {a.readingMinutes} min read
                  {a.series ? ` · ${a.series}` : ""}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" strokeWidth={2.2} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
