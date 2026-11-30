import { CoverImage } from "@/components/media/cover-image";
import { ChevronRight, Hash } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ContentPage } from "@/components/shell/content-page";
import { getPostsByTag, getTopics } from "@/lib/blog/data";

export const metadata: Metadata = {
  title: "Topics",
  description: "Browse Sprig by topic.",
};

export default async function TopicsPage() {
  const topics = await getTopics();
  const rows = await Promise.all(
    topics.map(async (topic) => {
      const posts = await getPostsByTag(topic.slug);
      const covers = posts.flatMap((p) => (p.kind === "article" ? [p.cover] : p.image ? [p.image] : [])).slice(0, 3);
      return { topic, count: posts.length, covers };
    }),
  );

  return (
    <ContentPage
      title="Topics"
      description={`${topics.length} topics, from craft to build notes`}
      icon={<Hash className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />}
    >
      <ul className="grid gap-3 pt-2 sm:grid-cols-2">
        {rows.map(({ topic, count, covers }) => (
          <li key={topic.slug}>
            <Link
              href={`/t/${topic.slug}`}
              className="group flex h-full flex-col gap-3 rounded-2xl border border-border bg-card p-3.5 shadow-[0_2px_0_var(--border-shadow)] transition-colors hover:border-foreground/15"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Hash className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-semibold tracking-tight text-foreground">{topic.label}</span>
                  <span className="mt-0.5 block truncate text-[12px] text-muted-foreground tabular-nums">
                    {count} {count === 1 ? "post" : "posts"}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
              <span className="line-clamp-2 text-[12.5px] leading-[18px] text-muted-foreground">{topic.description}</span>
              {covers.length ? (
                <span className="mt-auto grid grid-cols-3 gap-1.5" aria-hidden="true">
                  {covers.map((src) => (
                    <span key={src} className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-muted">
                      <CoverImage src={src} alt="" fill sizes="96px" className="object-cover" />
                    </span>
                  ))}
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </ContentPage>
  );
}
