// Tiny, safe markdown renderer for article bodies (and the /write preview).
// Builds React nodes directly — never injects HTML — so author text can't smuggle markup or scripts.
// Supports: ## / ### headings, > quotes, "- " lists, **bold**, *italic*, `code`, [text](url).
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type Block =
  | { type: "h2" | "h3" | "p" | "quote"; text: string }
  | { type: "list"; items: string[] };

/** Split markdown (a string, or the data layer's array of paragraphs) into blocks. */
export function parseBlocks(source: string | string[]): Block[] {
  const lines = (Array.isArray(source) ? source.join("\n\n") : source).replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let quote: string[] = [];
  let list: string[] = [];

  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join("\n") });
    if (quote.length) blocks.push({ type: "quote", text: quote.join("\n") });
    if (list.length) blocks.push({ type: "list", items: list });
    para = [];
    quote = [];
    list = [];
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const heading = /^(#{2,3})\s+(.+)$/.exec(line.trim());
    if (!line.trim()) {
      flush();
    } else if (heading) {
      flush();
      blocks.push({ type: heading[1].length === 2 ? "h2" : "h3", text: heading[2].trim() });
    } else if (/^\s*>/.test(line)) {
      if (para.length || list.length) flush();
      quote.push(line.replace(/^\s*>\s?/, ""));
    } else if (/^\s*-\s+/.test(line)) {
      if (para.length || quote.length) flush();
      list.push(line.replace(/^\s*-\s+/, ""));
    } else {
      if (quote.length || list.length) flush();
      para.push(line.trim());
    }
  }
  flush();
  return blocks;
}

// Order matters: code first (its contents stay literal), then links, bold, italic.
const INLINE = /`([^`\n]+)`|\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*((?:[^*]|\*(?!\*))+?)\*\*|\*([^*\s](?:[^*\n]*[^*\s])?)\*/g;

/**
 * Only relative paths, in-page anchors, http(s) and mailto links are rendered as links. Browsers treat "\" as "/", so a
 * backslash anywhere is refused, and a site-relative path may not start "//" or "/\" (both are protocol-relative URLs).
 */
function safeHref(url: string) {
  if (url.includes("\\")) return null;
  return /^(https?:\/\/|mailto:|\/(?![\/\\])|#)/i.test(url) ? url : null;
}

/** A line longer than this is rendered as plain text: the inline patterns rescan a line from every "[", so they go quadratic on junk. */
const MAX_INLINE_LINE = 4000;

export function renderInline(text: string, key = "i"): ReactNode[] {
  if (text.length > MAX_INLINE_LINE) {
    const lines = text.split("\n");
    if (lines.some((line) => line.length > MAX_INLINE_LINE)) {
      return lines.flatMap((line, i) => [
        ...(i > 0 ? [<br key={`${key}n${i}`} />] : []),
        ...(line.length > MAX_INLINE_LINE ? [line] : renderInline(line, `${key}l${i}`)),
      ]);
    }
  }
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    const start = m.index ?? 0;
    if (start > last) out.push(...withBreaks(text.slice(last, start), `${key}t${n}`));
    const k = `${key}-${n++}`;
    if (m[1] !== undefined) {
      out.push(
        <code key={k} className="rounded-md border border-border bg-muted px-1.5 py-px font-mono text-[0.86em] text-foreground">
          {m[1]}
        </code>,
      );
    } else if (m[2] !== undefined) {
      const href = safeHref(m[3]);
      const external = href !== null && /^https?:/i.test(href);
      out.push(
        href ? (
          <a
            key={k}
            href={href}
            {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
            className="font-semibold text-primary underline decoration-primary/40 underline-offset-[3px] transition-colors hover:decoration-primary"
          >
            {renderInline(m[2], k)}
          </a>
        ) : (
          // Unsafe scheme (javascript:, data:, …): show exactly what was written, as text.
          <span key={k}>{m[0]}</span>
        ),
      );
    } else if (m[4] !== undefined) {
      out.push(
        <strong key={k} className="font-bold text-foreground">
          {renderInline(m[4], k)}
        </strong>,
      );
    } else if (m[5] !== undefined) {
      out.push(
        <em key={k} className="italic">
          {renderInline(m[5], k)}
        </em>,
      );
    }
    last = start + m[0].length;
  }
  if (last < text.length) out.push(...withBreaks(text.slice(last), `${key}t${n}`));
  return out;
}

/** Single newlines inside a paragraph become line breaks. */
function withBreaks(text: string, key: string): ReactNode[] {
  const parts = text.split("\n");
  return parts.flatMap((part, i) => (i === 0 ? [part] : [<br key={`${key}b${i}`} />, part]));
}

/**
 * Article body. "card" = the editor preview column (DM Sans 15.5–16px / 1.7); "page" = the article page's 42rem
 * reading column (17–19px / 1.75, roomier headings and quotes).
 */
export function ArticleBody({ source, size = "card", className }: { source: string | string[]; size?: "card" | "page"; className?: string }) {
  const blocks = parseBlocks(source);
  const page = size === "page";
  return (
    <div
      className={cn(
        "break-words text-foreground/90",
        page ? "space-y-6 text-[17px] leading-[1.75] sm:text-[19px]" : "space-y-4 text-[15.5px] leading-[1.7] sm:text-[16px]",
        className,
      )}
    >
      {blocks.map((b, i) => {
        const k = `b${i}`;
        switch (b.type) {
          case "h2":
            return (
              <h2 key={k} className={page ? "pt-5 text-[23px] leading-[1.25] font-bold tracking-[-0.02em] text-foreground sm:text-[27px]" : "pt-3 text-[19px] leading-[26px] font-extrabold tracking-[-0.015em] text-foreground sm:text-[20px]"}>
                {renderInline(b.text, k)}
              </h2>
            );
          case "h3":
            return (
              <h3 key={k} className={page ? "pt-2 text-[19px] leading-[1.3] font-bold tracking-[-0.015em] text-foreground sm:text-[21px]" : "pt-1 text-[16.5px] leading-6 font-bold tracking-[-0.01em] text-foreground"}>
                {renderInline(b.text, k)}
              </h3>
            );
          case "quote":
            return (
              <blockquote
                key={k}
                className={
                  page
                    ? "border-l-[3px] border-primary py-1 pl-5 text-[20px] leading-[1.5] font-semibold tracking-[-0.015em] text-foreground sm:text-[23px]"
                    : "rounded-r-xl border-l-[3px] border-primary bg-primary/[0.06] py-2.5 pr-3 pl-4 text-[16.5px] leading-[1.6] font-semibold tracking-[-0.01em] text-foreground sm:text-[17px]"
                }
              >
                {renderInline(b.text, k)}
              </blockquote>
            );
          case "list":
            return (
              <ul key={k} className={cn("list-disc pl-5 marker:text-primary/70", page ? "space-y-2.5" : "space-y-1.5")}>
                {b.items.map((item, j) => (
                  <li key={`${k}-${j}`} className="pl-1">
                    {renderInline(item, `${k}-${j}`)}
                  </li>
                ))}
              </ul>
            );
          default:
            return <p key={k}>{renderInline(b.text, k)}</p>;
        }
      })}
    </div>
  );
}
