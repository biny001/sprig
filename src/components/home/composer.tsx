"use client";

import { CoverImage } from "@/components/media/cover-image";
import { X } from "lucide-react";
import { useState } from "react";
import { AuthorAvatar } from "@/components/feed/feed-avatar";
import { ImageAddIcon } from "@/components/icons/feed-icons";
import { cn } from "@/lib/utils";

export const NOTE_MAX = 280;
export type NoteDraft = { text: string; image?: string };

const cardShell = "rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]";

// Mock "attach a photo": cycles through the demo photos (public/demo) until uploads exist (Phase 2).
const SAMPLE_IMAGES = ["/demo/red-coffee.jpg", "/demo/forest-path.jpg", "/demo/cafe-table.jpg", "/demo/open-book.jpg"];

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** Author composer: "Share a quick note, {first name}…" (280 chars, optional image). */
export function Composer({ name, onPost }: { name: string; onPost: (draft: NoteDraft) => void }) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [focused, setFocused] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const canPost = text.trim().length > 0;
  const expanded = focused || text.length > 0 || image !== null;
  const left = NOTE_MAX - text.length;

  const post = () => {
    if (!canPost) return;
    onPost({ text: text.trim(), image: image ?? undefined });
    setText("");
    setImage(null);
  };

  const addImage = () => {
    setImage(SAMPLE_IMAGES[imageIndex % SAMPLE_IMAGES.length]);
    setImageIndex((i) => i + 1);
  };

  return (
    <div className={cn("relative transition-[border-color,background-color] duration-200 hover:border-foreground/15", cardShell, expanded && "border-foreground/15")}>
      <div className="flex items-center gap-3 px-3.5 py-3">
        <AuthorAvatar className="h-9 w-9 self-start [&>span]:text-[16px] [&>span]:font-normal" />
        <div className="relative min-w-0 flex-1">
          <textarea
            aria-label="Write a note"
            placeholder={`Share a quick note, ${firstName(name)}…`}
            rows={1}
            maxLength={NOTE_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                post();
              }
            }}
            className="field-sizing-content block max-h-60 min-h-0 w-full resize-none bg-transparent py-1.5 text-[15px] leading-6 text-foreground outline-none placeholder:text-muted-foreground/70"
          />
        </div>
        <button
          type="button"
          title="Add a photo"
          aria-label="Add a photo"
          onClick={addImage}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center self-start rounded-full text-primary transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-40"
        >
          <ImageAddIcon className="h-5 w-5" />
        </button>
      </div>

      {image ? (
        <div className="px-3.5 pb-3 sm:pl-[3.75rem]">
          <div className="relative aspect-[16/10] w-40 overflow-hidden rounded-xl border border-border bg-muted/30">
            <CoverImage alt="" src={image} fill sizes="160px" className="object-cover" />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => setImage(null)}
              className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/75"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {expanded ? (
        <div className="flex items-center justify-end gap-3 border-t border-border/60 px-3.5 py-2">
          <span
            aria-live="polite"
            className={cn("text-[12px] font-semibold tabular-nums", left <= 20 ? "text-destructive" : "text-muted-foreground")}
            title="Characters left"
          >
            {text.length}/{NOTE_MAX}
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={post}
            disabled={!canPost}
            className="inline-flex h-8 cursor-pointer items-center rounded-full bg-primary px-4 text-[12.5px] font-semibold text-primary-foreground transition-[filter,opacity] hover:brightness-95 disabled:cursor-default disabled:opacity-40"
          >
            Post note
          </button>
        </div>
      ) : null}
    </div>
  );
}
