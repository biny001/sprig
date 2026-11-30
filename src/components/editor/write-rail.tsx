"use client";

import { Check, ListChecks } from "lucide-react";
import { useViewer } from "@/lib/viewer-context";
import { cn } from "@/lib/utils";
import { PostsPanel } from "./posts-panel";
import { useMounted, useWrite } from "./write-context";

const GOAL_WORDS = 150;

/** Who is looking: decided on the server when Supabase is configured; "preview" resolves the `?as=` role on the client. */
export type WriteAccess = "author" | "reader" | "guest" | "preview";

/** /write rail: article list + publishing checklist + markdown tips for the author; the regular rail (`fallback`) for everyone else. */
export function WriteRail({ fallback, access }: { fallback: React.ReactNode; access: WriteAccess }) {
  const mounted = useMounted();
  const { role } = useViewer();
  const { published } = useWrite();
  const isAuthor = access === "preview" ? mounted && role === "author" : access === "author";
  if (!isAuthor || published !== null) return <>{fallback}</>;
  return (
    <div className="w-full pb-8">
      <div className="mt-3 flex flex-col gap-2.5">
        <PostsPanel />
        <Checklist />
        <MarkdownTips />
      </div>
    </div>
  );
}

function Checklist() {
  const { draft, words, canPublish } = useWrite();
  const items = [
    { label: "Title", done: draft.title.trim().length > 0, required: true },
    { label: "Some text to read", done: words > 0, required: true },
    { label: "Cover image", done: Boolean(draft.cover) },
    { label: "One-line excerpt", done: draft.excerpt.trim().length > 0 },
    { label: "1 to 3 topics", done: draft.tags.length > 0 },
    { label: `${GOAL_WORDS}+ words`, done: words >= GOAL_WORDS, hint: words < GOAL_WORDS ? `${words}/${GOAL_WORDS}` : undefined },
  ];
  const done = items.filter((i) => i.done).length;

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-[0_2px_0_var(--border-shadow)]">
      <div className="flex items-center gap-2 px-3.5 pt-3.5">
        <ListChecks className="h-5 w-5 shrink-0 text-primary" strokeWidth={2.1} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] leading-tight font-semibold tracking-tight text-foreground">Publishing checklist</p>
          <p className={cn("mt-0.5 text-[11.5px] leading-tight", canPublish ? "text-primary" : "text-muted-foreground")}>
            {canPublish ? "Ready to publish" : "Title and text are required"}
          </p>
        </div>
        <span className="text-[13px] font-bold text-foreground tabular-nums">
          {done}/{items.length}
        </span>
      </div>
      <div className="mx-3.5 mt-3 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(done / items.length) * 100}%` }} />
      </div>
      <ul className="space-y-0.5 px-2 pt-2 pb-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
            <span
              className={cn(
                "flex h-5 w-5 shrink-0 items-center justify-center rounded-full transition-colors",
                item.done ? "bg-primary text-primary-foreground" : "border-2 border-dashed border-border",
              )}
            >
              {item.done ? <Check className="h-3 w-3" strokeWidth={3.2} aria-hidden="true" /> : null}
            </span>
            <span className={cn("min-w-0 flex-1 truncate text-[13.5px] font-semibold tracking-tight", item.done ? "text-foreground" : "text-muted-foreground")}>
              {item.label}
            </span>
            {item.hint ? <span className="shrink-0 text-[11.5px] font-semibold text-muted-foreground tabular-nums">{item.hint}</span> : null}
            {item.required && !item.done ? (
              <span className="shrink-0 rounded-full bg-(--color-streak)/12 px-1.5 py-0.5 text-[10px] font-bold text-(--color-streak)">Required</span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

const TIPS: { syntax: string; result: React.ReactNode }[] = [
  { syntax: "**bold**", result: <strong className="font-bold text-foreground">bold</strong> },
  { syntax: "*italic*", result: <em>italic</em> },
  { syntax: "`code`", result: <code className="rounded-md border border-border bg-muted px-1.5 py-px font-mono text-[0.86em] text-foreground">code</code> },
  { syntax: "## Heading", result: <span className="font-extrabold text-foreground">Heading</span> },
  { syntax: "> Quote", result: <span className="border-l-2 border-primary pl-2 font-semibold text-foreground">Quote</span> },
  { syntax: "[text](url)", result: <span className="font-semibold text-primary underline decoration-primary/40 underline-offset-2">text</span> },
];

function MarkdownTips() {
  return (
    <section className="rounded-2xl border border-border bg-card px-3.5 pt-3.5 pb-3 text-card-foreground shadow-[0_2px_0_var(--border-shadow)]">
      <p className="text-[10.5px] font-bold tracking-[0.16em] text-muted-foreground uppercase">Markdown</p>
      <dl className="mt-2.5 space-y-2">
        {TIPS.map((t) => (
          <div key={t.syntax} className="flex items-center justify-between gap-3">
            <dt className="font-mono text-[12px] text-muted-foreground">{t.syntax}</dt>
            <dd className="text-[13px] text-muted-foreground">{t.result}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
