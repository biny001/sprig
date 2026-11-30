"use client";

import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { formatDate } from "@/components/article/format";
import { cn } from "@/lib/utils";
import { useWrite } from "./write-context";

/**
 * "Your articles": the author's drafts and published articles, each opening in the editor at /write/[id].
 * Rendered in the rail (lg+) and, below the editor, on small screens. Nothing in the local demo (no database).
 */
export function PostsPanel({ className }: { className?: string }) {
  const { posts, post } = useWrite();
  if (posts.length === 0) return null;
  const drafts = posts.filter((p) => p.status === "draft").length;

  return (
    <section aria-labelledby="your-articles" className={cn("overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-[0_2px_0_var(--border-shadow)]", className)}>
      <div className="flex items-center gap-2 px-3.5 pt-3.5 pb-2">
        <FileText className="h-5 w-5 shrink-0 text-primary" strokeWidth={2.1} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="your-articles" className="text-[14.5px] leading-tight font-semibold tracking-tight text-foreground">
            Your articles
          </h2>
          <p className="mt-0.5 text-[11.5px] leading-tight text-muted-foreground">
            {posts.length - drafts} live · {drafts} {drafts === 1 ? "draft" : "drafts"}
          </p>
        </div>
        <Link
          href="/write"
          title="Start a new article"
          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-border bg-card px-3 text-[12.5px] font-bold text-foreground shadow-[0_2px_0_var(--border-shadow)] transition-[border-color,transform,box-shadow] hover:border-foreground/15 active:translate-y-0.5 active:shadow-none"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" />
          New
        </Link>
      </div>
      <ul className="max-h-80 space-y-0.5 overflow-y-auto px-2 pb-2">
        {posts.map((p) => {
          const current = post?.id === p.id;
          return (
            <li key={p.id}>
              <Link
                href={`/write/${p.id}`}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                  current && "bg-muted/60",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-semibold tracking-tight text-foreground">{p.title}</span>
                  <span className="block text-[11.5px] leading-4 text-muted-foreground">{formatDate(p.updatedAt)}</span>
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    p.status === "published" ? "bg-primary/12 text-primary" : "bg-muted text-muted-foreground",
                  )}
                >
                  {p.status === "published" ? "Live" : "Draft"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
