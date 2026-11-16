"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { AuthorBadge, LikeIcon } from "@/components/icons/brand-icons";
import { AuthorAvatar } from "@/components/feed/feed-avatar";
import { RelativeTime } from "@/components/feed/relative-time";
import { RailAvatar } from "@/components/rail/rail-avatar";
import { UserAvatar } from "@/components/shell/user-avatar";
import type { Comment } from "@/lib/blog/types";
import { useViewer } from "@/lib/viewer-context";
import { cn } from "@/lib/utils";

type Row = {
  id: string;
  name: string;
  handle: string;
  /** Posted by the current viewer: avatar matches their account menu. */
  self?: boolean;
  isAuthor: boolean;
  text: string;
  createdAt: string;
  likes: number;
};

const toRow = (c: Comment): Row => ({
  id: c.id,
  name: c.reader.name,
  handle: c.reader.handle,
  isAuthor: false,
  text: c.text,
  createdAt: c.createdAt,
  likes: c.likes,
});

const MAX = 600;

export function Comments({ initial, total }: { initial: Comment[]; total: number }) {
  const { viewer, role } = useViewer();
  const [rows, setRows] = useState<Row[]>(() => [...initial].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(toRow));
  const [added, setAdded] = useState(0);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState("");
  const [nudge, setNudge] = useState(false);
  const guestRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!nudge) return;
    const t = window.setTimeout(() => setNudge(false), 1400);
    return () => window.clearTimeout(t);
  }, [nudge]);

  const submit = () => {
    const text = draft.trim();
    if (!text || !viewer) return;
    setRows((r) => [
      { id: `local-${Date.now()}`, name: viewer.name, handle: viewer.handle, self: true, isAuthor: role === "author", text, createdAt: new Date().toISOString(), likes: 0 },
      ...r,
    ]);
    setAdded((n) => n + 1);
    setDraft("");
  };

  const toggleLike = (id: string) => {
    if (role === "guest") {
      guestRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setNudge(true);
      return;
    }
    setLiked((l) => ({ ...l, [id]: !l[id] }));
  };

  const count = total + added;

  return (
    <section id="comments" aria-labelledby="comments-heading" className="scroll-mt-20 rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]">
      <div className="flex items-center gap-2 px-4 pt-3.5 pb-3">
        <MessageCircle className="h-5 w-5 shrink-0 text-primary" strokeWidth={2.1} aria-hidden="true" />
        <h2 id="comments-heading" className="text-[14.5px] leading-tight font-semibold tracking-tight text-foreground">
          Comments
        </h2>
        <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-muted px-1.5 text-[11.5px] font-bold text-muted-foreground tabular-nums">
          {count}
        </span>
      </div>

      <div className="px-3 pb-3">
        {role === "guest" ? (
          <div
            ref={guestRef}
            className={cn(
              "flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/40 px-3.5 py-3 transition-shadow duration-300 sm:flex-nowrap",
              nudge && "ring-2 ring-primary/50",
            )}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MessageCircle className="h-[18px] w-[18px]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <div className="min-w-[12rem] flex-1">
              <p className="text-[13.5px] font-semibold tracking-tight text-foreground">Sign in to join the conversation</p>
              <p className="mt-0.5 text-[12px] leading-4 text-muted-foreground">Readers can comment, like and save posts.</p>
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <Link
                href="/login"
                className="inline-flex h-9 items-center rounded-full px-3 text-[12.5px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[12.5px] font-semibold text-primary-foreground transition-[filter] hover:brightness-105"
              >
                Join free
              </Link>
            </div>
          </div>
        ) : viewer ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            className="rounded-xl border border-border bg-background/40 px-3 pt-3 pb-2.5 transition-colors focus-within:border-foreground/20"
          >
            <div className="flex gap-3">
              {role === "author" ? <AuthorAvatar className="h-8 w-8 [&>span]:text-[14px]" /> : <UserAvatar name={viewer.name} className="h-8 w-8 [&>span]:text-[15px]" />}
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value.slice(0, MAX))}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    submit();
                  }
                }}
                rows={2}
                aria-label="Write a comment"
                placeholder={role === "author" ? "Reply to your readers…" : `Add to the conversation, ${viewer.name}…`}
                className="field-sizing-content block min-h-12 w-full resize-none bg-transparent pt-1 text-[15px] leading-6 text-foreground outline-none placeholder:text-muted-foreground/70"
              />
            </div>
            <div className="mt-2 flex items-center justify-end gap-3">
              <span className={cn("text-[11.5px] text-muted-foreground tabular-nums", draft.length < MAX - 60 && "invisible")}>{MAX - draft.length}</span>
              <button
                type="submit"
                disabled={!draft.trim()}
                className="inline-flex h-9 cursor-pointer items-center rounded-full bg-primary px-4 text-[13px] font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] transition-all hover:brightness-105 active:translate-y-0.5 active:[box-shadow:none] disabled:pointer-events-none disabled:opacity-45"
              >
                Reply
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {rows.length ? (
        <ul className="divide-y divide-border/60 border-t border-border/60">
          {rows.map((c) => {
            const on = Boolean(liked[c.id]);
            const likes = c.likes + (on ? 1 : 0);
            return (
              <li key={c.id} className="flex gap-3 px-4 py-3.5 animate-in fade-in duration-300">
                {c.isAuthor ? (
                  <AuthorAvatar className="h-9 w-9" />
                ) : c.self ? (
                  <UserAvatar name={c.name} className="h-9 w-9 [&>span]:text-[16px]" />
                ) : (
                  <RailAvatar name={c.name} className="h-9 w-9" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate">
                    <span className="truncate text-[14.5px] font-semibold tracking-[-0.01em] text-foreground">{c.name}</span>
                    {c.isAuthor ? <AuthorBadge className="h-3.5 w-3.5 shrink-0" /> : null}
                    <span className="truncate text-[11.5px] text-muted-foreground">@{c.handle}</span>
                    <span aria-hidden="true" className="text-[11.5px] text-muted-foreground">·</span>
                    <RelativeTime iso={c.createdAt} className="shrink-0 text-[11.5px] text-muted-foreground tabular-nums" />
                  </p>
                  <p className="mt-0.5 text-[15px] leading-[1.5] break-words whitespace-pre-line text-foreground">{c.text}</p>
                  <div className="-ml-2 mt-1 flex items-center">
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={`Like comment, ${likes} likes`}
                      onClick={() => toggleLike(c.id)}
                      className={cn(
                        "inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2 text-[12.5px] font-bold tabular-nums transition-[color,transform] active:scale-90",
                        on ? "text-primary" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <LikeIcon filled={on} className="h-[17px] w-[17px]" />
                      {likes > 0 ? likes : null}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-border/60 px-4 py-6 text-center text-[13px] text-muted-foreground">
          {count > 0 ? "Older comments aren't available yet." : "No comments yet. Start the conversation."}
        </p>
      )}

      {rows.length > 0 && count > rows.length ? (
        <p className="border-t border-border/60 px-4 py-2.5 text-center text-[11.5px] font-medium text-muted-foreground">
          Showing the latest {rows.length} of {count}
        </p>
      ) : null}
    </section>
  );
}
