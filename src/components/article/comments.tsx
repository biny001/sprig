"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { AuthorBadge, LikeIcon } from "@/components/icons/brand-icons";
import { AuthorAvatar } from "@/components/feed/feed-avatar";
import { RelativeTime } from "@/components/feed/relative-time";
import { RailAvatar } from "@/components/rail/rail-avatar";
import { toast } from "@/components/shell/toast";
import { UserAvatar } from "@/components/shell/user-avatar";
import { loginHref, readerSignInEnabled } from "@/lib/auth";
import { addComment, deleteComment } from "@/lib/blog/actions-reader";
import { useCommentLikes } from "@/lib/blog/client-state";
import { checkComment, COMMENT_MAX } from "@/lib/blog/reader-input";
import type { Comment } from "@/lib/blog/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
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
  /** Sent to the server, not confirmed yet (Supabase configured only). Can't be liked or deleted until it is. */
  pending?: boolean;
};

const toRow = (c: Comment): Row => ({
  id: c.id,
  name: c.reader.name,
  handle: c.reader.handle,
  isAuthor: c.isAuthor === true,
  text: c.text,
  createdAt: c.createdAt,
  likes: c.likes,
});

const byNewest = (a: Row, b: Row) => b.createdAt.localeCompare(a.createdAt);
const NETWORK_FAILURE = "Couldn't reach the server. Check your connection, then try again.";

/**
 * Comment thread for one post. `postId` is the post's database id: with Supabase configured, replies, deletes and likes
 * are real (optimistic, rolled back on failure); without it everything stays local to the page, as in the preview.
 */
export function Comments({ initial, total, postId }: { initial: Comment[]; total: number; postId: string }) {
  const { viewer, role, ready } = useViewer();
  const pathname = usePathname();
  const remote = isSupabaseConfigured();
  // Readers sign in with Google only: without it there is nothing to nudge a guest toward, so the prompt stays hidden.
  const guestPrompt = readerSignInEnabled();
  const commentLikes = useCommentLikes(postId);
  const [rows, setRows] = useState<Row[]>(() => [...initial].map(toRow).sort(byNewest));
  // Comments that exist but were not loaded ("Showing the latest N of M"). Fixed at mount: after a reply the server may
  // re-render this page with a higher `total`, and the rows below already include that reply.
  const [hidden] = useState(() => Math.max(0, total - initial.length));
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [nudge, setNudge] = useState(false);
  const guestRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!nudge) return;
    const t = window.setTimeout(() => setNudge(false), 1400);
    return () => window.clearTimeout(t);
  }, [nudge]);

  // "Delete" asks once more; the question lapses on its own.
  useEffect(() => {
    if (confirming === null) return;
    const t = window.setTimeout(() => setConfirming(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirming]);

  const submit = async () => {
    if (!viewer || posting) return;
    const checked = checkComment(draft);
    if (!checked.ok) {
      if (draft.trim()) setError(checked.message);
      return;
    }
    const text = checked.value;
    setError(null);
    const tempId = `local-${Date.now()}`;
    setRows((r) => [
      { id: tempId, name: viewer.name, handle: viewer.handle, self: true, isAuthor: role === "author", text, createdAt: new Date().toISOString(), likes: 0, pending: remote },
      ...r,
    ]);
    setDraft("");
    if (!remote) return;

    setPosting(true);
    const result = await addComment(postId, text).catch(() => null);
    setPosting(false);
    if (result?.ok) {
      const { id, createdAt } = result.comment;
      setRows((r) => r.map((row) => (row.id === tempId ? { ...row, id, createdAt, pending: false } : row)));
      return;
    }
    // Roll back: drop the row and hand the text back, so nothing the reader typed is lost.
    setRows((r) => r.filter((row) => row.id !== tempId));
    setDraft((d) => d || text);
    setError(result ? result.message : NETWORK_FAILURE);
  };

  const remove = async (row: Row) => {
    setConfirming(null);
    setRows((r) => r.filter((x) => x.id !== row.id));
    if (!remote) return;
    const result = await deleteComment(row.id).catch(() => null);
    if (result?.ok) return;
    setRows((r) => [...r, row].sort(byNewest));
    toast(result ? result.message : NETWORK_FAILURE, { error: true });
  };

  const toggleLike = (row: Row) => {
    if (!ready) return;
    if (role === "guest") {
      if (!guestPrompt) return;
      guestRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      setNudge(true);
      return;
    }
    if (row.pending) return;
    void commentLikes.toggle(row.id);
  };

  const count = rows.length + hidden;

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
          guestPrompt ? (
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
                <p className="text-[13.5px] font-semibold tracking-tight text-foreground">Sign in to comment</p>
                <p className="mt-0.5 text-[12px] leading-4 text-muted-foreground">Readers can comment, like and save posts.</p>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                <Link
                  href={loginHref(pathname)}
                  className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[12.5px] font-semibold text-primary-foreground transition-[filter] hover:brightness-105"
                >
                  Sign in
                </Link>
              </div>
            </div>
          ) : null
        ) : viewer ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="rounded-xl border border-border bg-background/40 px-3 pt-3 pb-2.5 transition-colors focus-within:border-foreground/20"
          >
            <div className="flex gap-3">
              {role === "author" ? (
                <AuthorAvatar className="h-8 w-8 [&>span]:text-[14px]" />
              ) : (
                <UserAvatar name={viewer.name} src={viewer.avatarUrl} className="h-8 w-8 [&>span]:text-[15px]" />
              )}
              <textarea
                value={draft}
                onChange={(e) => {
                  setDraft(e.target.value.slice(0, COMMENT_MAX));
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    void submit();
                  }
                }}
                rows={2}
                aria-label="Write a comment"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "comment-error" : undefined}
                placeholder={role === "author" ? "Reply to your readers…" : `Add to the conversation, ${viewer.name}…`}
                className="field-sizing-content block min-h-12 w-full resize-none bg-transparent pt-1 text-[15px] leading-6 text-foreground outline-none placeholder:text-muted-foreground/70"
              />
            </div>
            <div className="mt-2 flex items-center justify-end gap-3">
              <span className={cn("text-[11.5px] text-muted-foreground tabular-nums", draft.length < COMMENT_MAX - 60 && "invisible")}>
                {COMMENT_MAX - draft.length}
              </span>
              <button
                type="submit"
                disabled={!draft.trim() || posting}
                className="inline-flex h-9 cursor-pointer items-center rounded-full bg-primary px-4 text-[13px] font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] transition-all hover:brightness-105 active:translate-y-0.5 active:[box-shadow:none] disabled:pointer-events-none disabled:opacity-45"
              >
                {posting ? "Posting…" : "Reply"}
              </button>
            </div>
            {error ? (
              <p id="comment-error" role="alert" className="mt-2 text-[12px] font-medium text-destructive">
                {error}
              </p>
            ) : null}
          </form>
        ) : null}
      </div>

      {rows.length ? (
        <ul className="divide-y divide-border/60 border-t border-border/60">
          {rows.map((c) => {
            const on = role !== "guest" && commentLikes.has(c.id);
            const likes = role === "guest" ? c.likes : commentLikes.count(c.id, c.likes);
            const mine = Boolean(c.self) || (viewer !== null && c.handle === viewer.handle);
            const canDelete = !c.pending && (role === "author" || mine);
            return (
              <li key={c.id} aria-busy={c.pending ? true : undefined} className={cn("flex gap-3 px-4 py-3.5 animate-in fade-in duration-300", c.pending && "opacity-70")}>
                {c.isAuthor ? (
                  <AuthorAvatar className="h-9 w-9" />
                ) : mine && viewer ? (
                  <UserAvatar name={c.name} src={viewer.avatarUrl} className="h-9 w-9 [&>span]:text-[16px]" />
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
                      onClick={() => toggleLike(c)}
                      className={cn(
                        "inline-flex h-8 cursor-pointer items-center gap-1 rounded-full px-2 text-[12.5px] font-bold tabular-nums transition-[color,transform] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:scale-90",
                        on ? "text-primary" : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      <LikeIcon filled={on} className="h-[17px] w-[17px]" />
                      {likes > 0 ? likes : null}
                    </button>
                    {canDelete ? (
                      <button
                        type="button"
                        aria-label={confirming === c.id ? "Confirm deleting this comment" : "Delete comment"}
                        onClick={() => (confirming === c.id ? void remove(c) : setConfirming(c.id))}
                        className={cn(
                          "ml-1 inline-flex h-8 cursor-pointer items-center rounded-full px-2 text-[12.5px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                          confirming === c.id ? "text-destructive" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {confirming === c.id ? "Confirm delete" : "Delete"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="border-t border-border/60 px-4 py-6 text-center text-[13px] text-muted-foreground">
          {count > 0
            ? "Older comments aren't available yet."
            : role === "guest" && !guestPrompt
              ? "No comments yet."
              : "No comments yet. Start the conversation."}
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
