// End-of-note navigation: "More notes" compact list + a card linking to the latest article.
// Same card + row rhythm as the article page's "More from {author}" and previous/next cards.
import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { ArrowRight, ChevronRight, StickyNote } from "lucide-react";
import { formatDate } from "@/components/article/format";
import type { Article, Note } from "@/lib/blog/types";
import { noteHref } from "./links";

export function MoreNotes({ notes }: { notes: Note[] }) {
  if (!notes.length) return null;
  return (
    <section aria-labelledby="more-notes-heading" className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-[0_2px_0_var(--border-shadow)]">
      <div className="flex items-center gap-2 px-4 pt-3.5">
        <h2 id="more-notes-heading" className="min-w-0 flex-1 truncate text-[14.5px] leading-tight font-semibold tracking-tight text-foreground">
          More notes
        </h2>
        <Link
          href="/archive"
          className="inline-flex h-7 shrink-0 items-center gap-0.5 pl-2.5 text-[12px] font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          See all
          <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        </Link>
      </div>
      <ul className="space-y-0.5 px-2 pt-2 pb-2">
        {notes.map((n) => (
          <li key={n.id}>
            <Link href={noteHref(n)} className="group flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/60">
              <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted/60 text-muted-foreground">
                {n.image ? (
                  <CoverImage alt="" src={n.image} fill sizes="48px" className="object-cover" />
                ) : (
                  <StickyNote className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-2 text-[14px] leading-[19px] font-medium tracking-[-0.01em] text-foreground">{n.text}</span>
                <span className="mt-1 block truncate text-[11.5px] text-muted-foreground tabular-nums">
                  {formatDate(n.publishedAt)} · {n.comments} {n.comments === 1 ? "comment" : "comments"}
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

export function LatestArticleCard({ article }: { article: Article }) {
  return (
    <Link
      href={`/p/${article.slug}`}
      className="group flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-card p-2.5 pr-3.5 shadow-[0_2px_0_var(--border-shadow)] transition-[border-color,transform,box-shadow] hover:border-foreground/15 active:translate-y-0.5 active:shadow-none"
    >
      <span className="relative h-14 w-[4.75rem] shrink-0 overflow-hidden rounded-xl bg-muted/30">
        <CoverImage alt="" src={article.cover} fill sizes="76px" className="object-cover" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-bold tracking-[0.16em] text-muted-foreground uppercase">Latest article</span>
        <span className="mt-1 line-clamp-2 text-[14px] leading-[19px] font-semibold tracking-[-0.01em] text-foreground">{article.title}</span>
        <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground tabular-nums">
          {formatDate(article.publishedAt)} · {article.readingMinutes} min read
        </span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground/70 transition-transform group-hover:translate-x-0.5" strokeWidth={2.4} aria-hidden="true" />
    </Link>
  );
}
