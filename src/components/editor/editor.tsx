"use client";

import { useRef, useState } from "react";
import { Bold, Check, Code, Eye, Heading2, Italic, Link as LinkIcon, PenLine, Quote, type LucideIcon } from "lucide-react";
import { ArticleHeader } from "@/components/article/article-header";
import { formatDate, readingMinutes } from "@/components/article/format";
import { ArticleBody } from "@/components/article/markdown";
import { topics } from "@/lib/blog/data";
import { cn } from "@/lib/utils";
import { CoverPicker } from "./cover-picker";
import { useWrite } from "./write-context";

const MAX_TAGS = 3;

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
  const { draft, update, words, savedAt, dirty, save, publish, canPublish } = useWrite();
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [justSaved, setJustSaved] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const excerptRef = useRef<HTMLTextAreaElement>(null);
  const minutes = readingMinutes(words);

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

  const onSave = () => {
    if (save()) {
      setJustSaved(true);
      window.setTimeout(() => setJustSaved(false), 1600);
    }
  };

  const toggleTag = (slug: string) => {
    const has = draft.tags.includes(slug);
    if (!has && draft.tags.length >= MAX_TAGS) return;
    update({ tags: has ? draft.tags.filter((t) => t !== slug) : [...draft.tags, slug] });
  };

  const status = dirty
    ? "Unsaved changes"
    : savedAt
      ? `Draft saved ${new Date(savedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`
      : "New draft · only you can see this";

  return (
    <div className="space-y-4">
      {/* Page header (ContentPage header chrome) with the two primary actions */}
      <header className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5 shadow-[0_2px_0_var(--border-shadow)]">
        <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary sm:flex">
          <PenLine className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[17px] leading-6 font-extrabold tracking-tight text-foreground">New article</h1>
          <p className={cn("truncate text-[12.5px] leading-[18px]", dirty ? "text-(--color-streak)" : "text-muted-foreground")} role="status">
            {status}
          </p>
        </div>
        <button
          type="button"
          onClick={onSave}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-[13px] font-bold text-foreground shadow-[0_2px_0_var(--border-shadow)] transition-[border-color,transform,box-shadow] hover:border-foreground/15 active:translate-y-0.5 active:shadow-none"
        >
          {justSaved ? <Check className="h-4 w-4 text-primary" strokeWidth={2.6} aria-hidden="true" /> : null}
          {justSaved ? "Saved" : "Save draft"}
        </button>
        <button
          type="button"
          onClick={publish}
          disabled={!canPublish}
          title={canPublish ? "Publish article" : "Add a title and some text first"}
          className="inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full bg-primary px-4 text-[13px] font-extrabold text-primary-foreground shadow-[0_3px_0_var(--primary-shadow)] transition-all hover:brightness-105 active:translate-y-0.5 active:[box-shadow:none] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
        >
          Publish
        </button>
      </header>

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
            <CoverPicker cover={draft.cover} onChange={(cover) => update({ cover })} />

            <textarea
              value={draft.title}
              onChange={(e) => update({ title: e.target.value.replace(/\n/g, " ").slice(0, 120) })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  excerptRef.current?.focus();
                }
              }}
              rows={1}
              aria-label="Title"
              placeholder="Title"
              className="field-sizing-content mt-4 block w-full resize-none bg-transparent text-[24px] leading-[30px] font-extrabold tracking-[-0.025em] text-foreground outline-none placeholder:text-muted-foreground/45 sm:text-[30px] sm:leading-[36px]"
            />
            <textarea
              ref={excerptRef}
              value={draft.excerpt}
              onChange={(e) => update({ excerpt: e.target.value.replace(/\n/g, " ").slice(0, 200) })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  bodyRef.current?.focus();
                }
              }}
              rows={1}
              aria-label="Excerpt"
              placeholder="A one-line excerpt for cards and link previews"
              className="field-sizing-content mt-2 block w-full resize-none bg-transparent text-[15.5px] leading-[1.55] text-muted-foreground outline-none placeholder:text-muted-foreground/45"
            />

            <div className="mt-4 flex flex-wrap items-center gap-1.5" role="group" aria-label={`Topics, pick up to ${MAX_TAGS}`}>
              <span className="mr-1 text-[10.5px] font-bold tracking-[0.16em] text-muted-foreground uppercase">Topics</span>
              {topics.map((t) => {
                const on = draft.tags.includes(t.slug);
                const full = !on && draft.tags.length >= MAX_TAGS;
                return (
                  <button
                    key={t.slug}
                    type="button"
                    aria-pressed={on}
                    disabled={full}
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
            placeholder={"Start writing…\n\n## Use headings to break it up\n\n> Quotes get a green rule"}
            className="field-sizing-content block min-h-[22rem] w-full resize-none bg-transparent px-4 py-4 text-[15.5px] leading-[1.7] text-foreground outline-none placeholder:text-muted-foreground/45 sm:px-5 sm:text-[16px]"
          />

          <div className="flex items-center gap-2 border-t border-border/60 px-4 py-2.5 text-[11.5px] text-muted-foreground sm:px-5">
            <span className="tabular-nums">
              {draft.body.length.toLocaleString()} characters
            </span>
            <span className="flex-1" />
            <span className="hidden sm:inline">Ctrl+B bold · Ctrl+I italic · Ctrl+K link</span>
          </div>
        </div>
      ) : (
        <article className="rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]">
          <div className="px-4 pt-4 sm:px-5">
            <ArticleHeader
              title={draft.title.trim() || "Untitled article"}
              excerpt={draft.excerpt.trim() || undefined}
              cover={draft.cover}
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
    </div>
  );
}
