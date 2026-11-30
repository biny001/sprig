"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Bold,
  Check,
  Code,
  ExternalLink,
  Eye,
  Heading2,
  Info,
  Italic,
  Link as LinkIcon,
  Loader2,
  PenLine,
  Quote,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { ArticleHeader } from "@/components/article/article-header";
import { formatDate } from "@/components/article/format";
import { ArticleBody } from "@/components/article/markdown";
import { BODY_MAX, EXCERPT_MAX, MAX_TAGS, TITLE_MAX } from "@/lib/blog/author-rules";
import { cn } from "@/lib/utils";
import { CoverPicker } from "./cover-picker";
import { PostsPanel } from "./posts-panel";
import { useWrite } from "./write-context";

const ghostBtn =
  "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[13px] font-bold text-foreground shadow-[0_2px_0_var(--border-shadow)] transition-[border-color,transform,box-shadow] hover:border-foreground/15 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none disabled:active:translate-y-0";
const primaryBtn =
  "inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-[13px] font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] transition-all hover:brightness-105 active:translate-y-0.5 active:[box-shadow:none] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:active:translate-y-0";

const Spinner = () => <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.4} aria-hidden="true" />;

// ---------------------------------------------------------------------------------------------
// Markdown toolbar edits. Each returns the range to replace plus the selection to restore.
// ---------------------------------------------------------------------------------------------

type Edit = { from: number; to: number; insert: string; selStart: number; selEnd: number };

function wrap(text: string, s: number, e: number, mark: string, placeholder: string): Edit {
  const selected = text.slice(s, e);
  // Toggle off when the selection is already wrapped.
  if (text.slice(s - mark.length, s) === mark && text.slice(e, e + mark.length) === mark) {
    return { from: s - mark.length, to: e + mark.length, insert: selected, selStart: s - mark.length, selEnd: e - mark.length };
  }
  const inner = selected || placeholder;
  return { from: s, to: e, insert: mark + inner + mark, selStart: s + mark.length, selEnd: s + mark.length + inner.length };
}

function prefixLines(text: string, s: number, e: number, prefix: string): Edit {
  const from = text.lastIndexOf("\n", s - 1) + 1;
  const nl = text.indexOf("\n", e);
  const to = nl === -1 ? text.length : nl;
  const lines = text.slice(from, to).split("\n");
  const strip = (l: string) => l.replace(/^(#{1,6}\s+|>\s?)/, "");
  const allHave = lines.every((l) => l.startsWith(prefix));
  const insert = lines.map((l) => (allHave ? l.slice(prefix.length) : prefix + strip(l))).join("\n");
  return { from, to, insert, selStart: from, selEnd: from + insert.length };
}

function link(text: string, s: number, e: number): Edit {
  const selected = text.slice(s, e);
  if (/^https?:\/\/\S+$/.test(selected)) {
    const insert = `[link text](${selected})`;
    return { from: s, to: e, insert, selStart: s + 1, selEnd: s + 10 };
  }
  const label = selected || "link text";
  const insert = `[${label}](https://)`;
  const urlStart = s + label.length + 3;
  return selected
    ? { from: s, to: e, insert, selStart: urlStart, selEnd: urlStart + 8 }
    : { from: s, to: e, insert, selStart: s + 1, selEnd: s + 1 + label.length };
}

type Tool = { id: string; label: string; icon: LucideIcon; keys?: string; run: (t: string, s: number, e: number) => Edit };

const TOOLS: Tool[] = [
  { id: "bold", label: "Bold", icon: Bold, keys: "Ctrl+B", run: (t, s, e) => wrap(t, s, e, "**", "bold text") },
  { id: "italic", label: "Italic", icon: Italic, keys: "Ctrl+I", run: (t, s, e) => wrap(t, s, e, "*", "italic text") },
  { id: "heading", label: "Heading", icon: Heading2, run: (t, s, e) => prefixLines(t, s, e, "## ") },
  { id: "quote", label: "Quote", icon: Quote, run: (t, s, e) => prefixLines(t, s, e, "> ") },
  { id: "code", label: "Inline code", icon: Code, keys: "Ctrl+E", run: (t, s, e) => wrap(t, s, e, "`", "code") },
  { id: "link", label: "Link", icon: LinkIcon, keys: "Ctrl+K", run: link },
];

const SHORTCUTS: Record<string, string> = { b: "bold", i: "italic", e: "code", k: "link" };

// ---------------------------------------------------------------------------------------------

export function Editor() {
  const w = useWrite();
  const { mode: dataMode, post, topics, draft, update, words, minutes, savedAt, dirty, busy, error, uploading, save, publish, unpublish, canPublish } = w;
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [justSaved, setJustSaved] = useState(false);
  const titleRef = useRef<HTMLTextAreaElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const excerptRef = useRef<HTMLTextAreaElement>(null);
  const local = dataMode === "local";
  const published = post?.status === "published";
  const locked = busy !== null;
  const canSave = local || draft.title.trim().length > 0;
  const fieldError = error?.field;

  // A server error about a field: show the Write tab and put the cursor where the fix goes.
  useEffect(() => {
    if (fieldError !== "title" && fieldError !== "excerpt" && fieldError !== "body") return;
    setMode("write");
    const target = fieldError === "title" ? titleRef : fieldError === "excerpt" ? excerptRef : bodyRef;
    const frame = requestAnimationFrame(() => target.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [error, fieldError]);

  // Topics the post carries but the topic list no longer has stay visible, so they can be unpicked.
  const topicChoices = [...topics, ...draft.tags.filter((slug) => !topics.some((t) => t.slug === slug)).map((slug) => ({ slug, label: slug, description: "" }))];

  const applyTool = (tool: Tool) => {
    const el = bodyRef.current;
    if (!el) return;
    const { from, to, insert, selStart, selEnd } = tool.run(el.value, el.selectionStart, el.selectionEnd);
    el.focus();
    el.setSelectionRange(from, to);
    // insertText keeps the browser's undo stack; fall back to a controlled update where unsupported.
    const ok = typeof document.execCommand === "function" && document.execCommand("insertText", false, insert);
    if (!ok) update({ body: el.value.slice(0, from) + insert + el.value.slice(to) });
    requestAnimationFrame(() => el.setSelectionRange(selStart, selEnd));
  };

  const onSave = async () => {
    if (await save()) {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1600);
    }
  };

  const toggleTag = (slug: string) => {
    const has = draft.tags.includes(slug);
    if (!has && draft.tags.length >= MAX_TAGS) return;
    update({ tags: has ? draft.tags.filter((t) => t !== slug) : [...draft.tags, slug] });
  };

  const savedTime = savedAt ? new Date(savedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : null;
  const status = dirty
    ? "Unsaved changes"
    : published
      ? `Published${savedTime ? ` · saved ${savedTime}` : ""}`
      : savedTime
        ? `Draft saved ${savedTime}`
        : "New draft · only you can see this";

  return (
    <div className="space-y-4">
      {/* Page header (ContentPage header chrome) with the two primary actions */}
      <header className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-[0_2px_0_var(--border-shadow)]">
        <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary sm:flex">
          <PenLine className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] leading-6 font-extrabold tracking-tight text-foreground">{post ? "Edit article" : "New article"}</h1>
          <p className={cn("truncate text-[12.5px] leading-[18px]", dirty ? "text-(--color-streak)" : "text-muted-foreground")} role="status">
            {status}
          </p>
        </div>
        {published ? (
          <>
            <button type="button" onClick={unpublish} disabled={locked} title="Take it off the site and keep it as a draft" className={ghostBtn}>
              {busy === "unpublish" ? <Spinner /> : null}
              {busy === "unpublish" ? "Unpublishing…" : "Unpublish"}
            </button>
            <button
              type="button"
              onClick={onSave}
              disabled={locked || uploading || !canPublish}
              title={canPublish ? "Save changes to the live article" : "An article needs a title and some text"}
              className={primaryBtn}
            >
              {busy === "save" ? <Spinner /> : justSaved ? <Check className="h-4 w-4" strokeWidth={2.8} aria-hidden="true" /> : null}
              {busy === "save" ? "Saving…" : justSaved ? "Saved" : "Update"}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onSave}
              disabled={locked || uploading || !canSave}
              title={canSave ? "Save as a draft" : "Add a title first"}
              className={ghostBtn}
            >
              {busy === "save" ? <Spinner /> : justSaved ? <Check className="h-4 w-4 text-primary" strokeWidth={2.6} aria-hidden="true" /> : null}
              {busy === "save" ? "Saving…" : justSaved ? "Saved" : "Save draft"}
            </button>
            <button
              type="button"
              onClick={publish}
              disabled={locked || uploading || !canPublish}
              title={canPublish ? "Publish article" : "Add a title and some text first"}
              className={primaryBtn}
            >
              {busy === "publish" ? <Spinner /> : null}
              {busy === "publish" ? "Publishing…" : "Publish"}
            </button>
          </>
        )}
      </header>

      {local ? (
        <p className="flex items-start gap-2 px-1 text-[12px] leading-4 text-muted-foreground">
          <Info className="mt-px h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          Demo mode: Supabase isn&apos;t connected, so drafts stay in this browser and nothing is published.
        </p>
      ) : null}

      {error ? (
        <div role="alert" id="write-error" className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-[13.5px] leading-5 font-semibold text-destructive">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
          <p className="min-w-0 flex-1">{error.message}</p>
        </div>
      ) : null}

      {/* Write / Preview segmented control (feed-tabs chrome) + live counts */}
      <div className="flex items-center gap-3">
        <div role="tablist" aria-label="Editor mode" className="relative grid w-[220px] grid-cols-2 rounded-2xl bg-muted/60 p-1">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)] transition-transform duration-300 ease-[cubic-bezier(0.25,1,0.5,1)]"
            style={{ width: "calc((100% - 0.5rem) / 2)", transform: `translateX(${mode === "write" ? 0 : 100}%)` }}
          />
          {(
            [
              { id: "write", label: "Write", Icon: PenLine },
              { id: "preview", label: "Preview", Icon: Eye },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setMode(id)}
                className={cn(
                  "relative z-10 inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl text-[13px] transition-colors duration-200",
                  active ? "font-extrabold text-foreground" : "font-semibold text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} strokeWidth={2.2} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
        <p className="ml-auto text-right text-[12px] leading-4 font-semibold text-muted-foreground tabular-nums" aria-live="polite">
          {words} {words === 1 ? "word" : "words"}
          <span className="mx-1.5" aria-hidden="true">·</span>
          {minutes} min read
        </p>
      </div>

      {mode === "write" ? (
        <div className="rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]">
          <div className="px-4 pt-4 sm:px-5">
            <CoverPicker
              cover={draft.cover}
              pendingUrl={w.pendingCover}
              uploading={uploading}
              disabled={locked}
              error={w.coverError}
              invalid={fieldError === "cover"}
              onFile={w.pickCoverFile}
              onSample={w.pickSample}
              onClear={w.clearCover}
            />

            <textarea
              ref={titleRef}
              value={draft.title}
              readOnly={locked}
              onChange={(e) => update({ title: e.target.value.replace(/\n/g, " ").slice(0, TITLE_MAX) })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  excerptRef.current?.focus();
                }
              }}
              rows={1}
              aria-label="Title"
              aria-invalid={fieldError === "title" || undefined}
              aria-describedby={fieldError === "title" ? "write-error" : undefined}
              placeholder="Title"
              className="field-sizing-content mt-4 block w-full resize-none bg-transparent text-[24px] leading-[30px] font-extrabold tracking-[-0.025em] text-foreground outline-none placeholder:text-muted-foreground/45 aria-invalid:text-destructive sm:text-[30px] sm:leading-[36px]"
            />
            <textarea
              ref={excerptRef}
              value={draft.excerpt}
              readOnly={locked}
              onChange={(e) => update({ excerpt: e.target.value.replace(/\n/g, " ").slice(0, EXCERPT_MAX) })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  bodyRef.current?.focus();
                }
              }}
              rows={1}
              aria-label="Excerpt"
              aria-invalid={fieldError === "excerpt" || undefined}
              aria-describedby={fieldError === "excerpt" ? "write-error" : undefined}
              placeholder="A one-line excerpt for cards and link previews"
              className="field-sizing-content mt-2 block w-full resize-none bg-transparent text-[15.5px] leading-[1.55] text-muted-foreground outline-none placeholder:text-muted-foreground/45 aria-invalid:text-destructive"
            />

            {topicChoices.length > 0 ? (
              <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label={`Topics, pick up to ${MAX_TAGS}`}>
                <span className="mr-1 text-[10.5px] font-bold tracking-[0.16em] text-muted-foreground uppercase">Topics</span>
                {topicChoices.map((t) => {
                  const on = draft.tags.includes(t.slug);
                  const full = !on && draft.tags.length >= MAX_TAGS;
                  return (
                    <button
                      key={t.slug}
                      type="button"
                      aria-pressed={on}
                      disabled={full || locked}
                      title={full ? `Up to ${MAX_TAGS} topics` : t.description}
                      onClick={() => toggleTag(t.slug)}
                      className={cn(
                        "inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border px-3 text-[12.5px] font-semibold transition-[color,background-color,border-color,transform] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40",
                        on ? "border-primary/35 bg-primary/10 text-primary" : "border-border bg-card text-muted-foreground hover:border-foreground/15 hover:text-foreground",
                      )}
                    >
                      {on ? <Check className="-ml-0.5 h-3.5 w-3.5" strokeWidth={2.6} aria-hidden="true" /> : null}
                      {t.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>

          {/* Toolbar sticks to the top of the viewport while the body scrolls (md+) */}
          <div
            role="toolbar"
            aria-label="Formatting"
            className="z-20 mt-4 flex items-center gap-0.5 border-y border-border/60 bg-card/95 px-2 py-1.5 backdrop-blur-xl sm:px-3 md:sticky md:top-0"
          >
            {TOOLS.map((tool) => (
              <button
                key={tool.id}
                type="button"
                aria-label={tool.label}
                title={tool.keys ? `${tool.label} (${tool.keys})` : tool.label}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyTool(tool)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-muted-foreground transition-[color,background-color,transform] hover:bg-muted/70 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary active:scale-90"
              >
                <tool.icon className="h-[18px] w-[18px]" strokeWidth={2.2} />
              </button>
            ))}
            <span className="flex-1" />
            <span className="hidden pr-1 text-[11.5px] font-medium text-muted-foreground sm:inline">Markdown supported</span>
          </div>

          <textarea
            ref={bodyRef}
            value={draft.body}
            readOnly={locked}
            maxLength={BODY_MAX}
            onChange={(e) => update({ body: e.target.value })}
            onKeyDown={(e) => {
              const id = (e.metaKey || e.ctrlKey) && !e.altKey ? SHORTCUTS[e.key.toLowerCase()] : undefined;
              const tool = id ? TOOLS.find((t) => t.id === id) : undefined;
              if (tool) {
                e.preventDefault();
                applyTool(tool);
              }
            }}
            aria-label="Article body"
            aria-invalid={fieldError === "body" || undefined}
            aria-describedby={fieldError === "body" ? "write-error" : undefined}
            placeholder={"Start writing…\n\n## Use headings to break it up\n\n> Quotes get a green rule"}
            className="field-sizing-content block min-h-[22rem] w-full resize-none bg-transparent px-4 py-4 text-[15.5px] leading-[1.7] text-foreground outline-none placeholder:text-muted-foreground/45 sm:px-5 sm:text-[16px]"
          />

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 px-4 py-2.5 text-[11.5px] text-muted-foreground sm:px-5">
            <span className={cn("tabular-nums", draft.body.length > BODY_MAX * 0.9 && "font-semibold text-destructive")}>
              {draft.body.length.toLocaleString()} characters
            </span>
            <span className="flex-1" />
            <span className="hidden sm:inline">Ctrl+B bold · Ctrl+I italic · Ctrl+K link</span>
            {published && post ? (
              <Link href={`/p/${post.slug}`} className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">
                View live
                <ExternalLink className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
              </Link>
            ) : null}
            {post ? <DeleteArticle /> : null}
          </div>
        </div>
      ) : (
        <article className="rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]">
          <div className="px-4 pt-4 sm:px-5">
            <ArticleHeader
              title={draft.title.trim() || "Untitled article"}
              excerpt={draft.excerpt.trim() || undefined}
              cover={w.pendingCover ?? draft.cover?.url ?? null}
              tags={draft.tags}
              staticTags
              dateLabel={formatDate(new Date().toISOString())}
              readingMinutes={Math.max(1, minutes)}
            />
          </div>
          <div className="mx-4 mt-5 border-t border-border/60 pt-5 pb-7 sm:mx-5">
            {draft.body.trim() ? (
              <ArticleBody source={draft.body} />
            ) : (
              <p className="py-8 text-center text-[13.5px] text-muted-foreground">Nothing to preview yet. Switch to Write and start your first paragraph.</p>
            )}
          </div>
        </article>
      )}

      {/* The rail hides below lg, so the article list sits under the editor there. */}
      <PostsPanel className="lg:hidden" />
    </div>
  );
}

/** Footer control for a saved article: one click arms it, a second (inside the group) deletes. Esc or Cancel backs out. */
function DeleteArticle() {
  const { busy, remove } = useWrite();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        disabled={busy !== null}
        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-muted-foreground transition-colors hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Trash2 className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
        Delete article
      </button>
    );
  }

  const deleting = busy === "delete";
  return (
    <span
      role="group"
      aria-label="Confirm delete"
      className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !deleting) setConfirming(false);
      }}
    >
      <span className="font-semibold text-foreground">Delete for good? Comments and likes go too.</span>
      <button
        type="button"
        autoFocus
        disabled={deleting}
        onClick={() => setConfirming(false)}
        className="inline-flex h-7 cursor-pointer items-center rounded-full border border-border bg-card px-3 font-bold text-foreground transition-colors hover:border-foreground/15 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={deleting}
        onClick={() => void remove()}
        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-destructive px-3 font-bold text-destructive-foreground transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.4} aria-hidden="true" /> : null}
        {deleting ? "Deleting…" : "Delete"}
      </button>
    </span>
  );
}
