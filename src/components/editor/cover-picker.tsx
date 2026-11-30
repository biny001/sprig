"use client";

import { CoverImage } from "@/components/media/cover-image";
import { useRef } from "react";
import { ImagePlus, Loader2, Upload, X } from "lucide-react";
import { COVER_ACCEPT } from "@/lib/blog/author-rules";
import { cn } from "@/lib/utils";
import type { EditorCover } from "./types";

// Sample photos (public/demo, Unsplash License): always selectable, handy before a first upload. Stored as 'demo/<file>'.
const SCENES = ["cafe-table", "studio-desk", "open-book", "notebook-writing", "desk-setup", "laptop-typing", "red-coffee", "forest-path"].map(
  (name) => `/demo/${name}.jpg`,
);

type Props = {
  cover: EditorCover | null;
  /** Local preview of a file that is still uploading. */
  pendingUrl: string | null;
  uploading: boolean;
  /** Disables every control (a save is running). */
  disabled?: boolean;
  error: string | null;
  invalid?: boolean;
  onFile: (file: File) => void;
  onSample: (url: string | null) => void;
  onClear: () => void;
};

/** Cover slot: upload an image (JPEG / PNG / WebP / AVIF, 5 MB) or pick one of the sample photos. */
export function CoverPicker({ cover, pendingUrl, uploading, disabled = false, error, invalid = false, onFile, onSample, onClear }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const locked = disabled || uploading;
  const shown = pendingUrl ?? cover?.url ?? null;

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) onFile(file);
  };

  return (
    <div>
      <input ref={fileRef} type="file" accept={COVER_ACCEPT} onChange={onPick} className="hidden" aria-hidden="true" tabIndex={-1} />
      {shown ? (
        <div className="group relative aspect-4/3 w-full overflow-hidden rounded-xl bg-muted/30 sm:aspect-[16/9] sm:rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element -- may be a local upload preview (blob: URL), which next/image cannot optimise */}
          <img alt="Cover preview" src={shown} className={cn("absolute inset-0 h-full w-full object-cover transition-opacity", uploading && "opacity-60")} />
          <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/45 to-transparent" />
          {uploading ? (
            <span role="status" className="absolute inset-0 flex items-center justify-center gap-2 text-[13px] font-semibold text-white">
              <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2.4} aria-hidden="true" />
              Uploading…
            </span>
          ) : (
            <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
              <button
                type="button"
                disabled={locked}
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-black/55 px-3 text-[12.5px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-black/70 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
                Replace
              </button>
              <button
                type="button"
                aria-label="Remove cover"
                title="Remove cover"
                disabled={locked}
                onClick={onClear}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-md transition-colors hover:bg-black/70 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="h-4 w-4" strokeWidth={2.2} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          disabled={locked}
          aria-invalid={invalid || undefined}
          onClick={() => fileRef.current?.click()}
          className="flex aspect-[16/8] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border bg-muted/30 px-4 text-center transition-colors hover:border-primary/40 hover:bg-primary/[0.04] disabled:cursor-not-allowed disabled:opacity-60 sm:aspect-[16/6] sm:rounded-2xl"
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <ImagePlus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="text-[14px] font-semibold tracking-tight text-foreground">Add a cover image</span>
          <span className="text-[12px] leading-4 text-muted-foreground">JPEG, PNG, WebP or AVIF up to 5 MB, or pick a sample photo below</span>
        </button>
      )}

      {error ? (
        <p role="alert" className="mt-2 text-[12.5px] leading-[18px] font-semibold text-destructive">
          {error}
        </p>
      ) : null}

      <div className="-mx-1 mt-2 flex items-center gap-2 overflow-x-auto p-1 no-scrollbar sm:grid sm:grid-cols-8 sm:overflow-visible" role="radiogroup" aria-label="Sample photos">
        {SCENES.map((src, i) => {
          const active = cover?.url === src && !pendingUrl;
          return (
            <button
              key={src}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`Use sample photo ${i + 1}`}
              disabled={locked}
              onClick={() => onSample(active ? null : src)}
              className={cn(
                "relative h-11 w-16 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-muted/30 transition-[transform,box-shadow] hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 sm:aspect-[16/11] sm:h-auto sm:w-full",
                active ? "ring-2 ring-primary ring-offset-2 ring-offset-card" : "ring-1 ring-border",
              )}
            >
              <CoverImage alt="" src={src} fill sizes="96px" className="object-cover" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
