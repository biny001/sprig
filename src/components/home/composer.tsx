"use client";

import { CoverImage } from "@/components/media/cover-image";
import { Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AuthorAvatar } from "@/components/feed/feed-avatar";
import { ImageAddIcon } from "@/components/icons/feed-icons";
import { createNote } from "@/lib/blog/actions-author";
import { COVER_ACCEPT, NOTE_MAX, validateImageFile } from "@/lib/blog/author-rules";
import type { Note } from "@/lib/blog/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { removeUploadedCover, uploadCover } from "@/lib/supabase/storage";
import { cn } from "@/lib/utils";

const cardShell = "rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]";

// Local demo only (Supabase not connected): "attach a photo" cycles through the sample photos (public/demo).
const SAMPLE_IMAGES = ["/demo/red-coffee.jpg", "/demo/forest-path.jpg", "/demo/cafe-table.jpg", "/demo/open-book.jpg"];

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

/** `url` is what the preview shows; `file` is set when it is a local pick that still has to be uploaded. */
type Attachment = { url: string; file: File | null };

const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/**
 * Author composer: "Share a quick note, {first name}…" (280 chars, optional image).
 * Connected: the image uploads to Storage, then the note is saved by the `createNote` Server Action, and `onPosted`
 * receives the saved note. Not connected: the note stays in the page (`local-…` id) with a sample photo.
 */
export function Composer({ name, onPosted }: { name: string; onPosted: (note: Note) => void }) {
  const connected = isSupabaseConfigured();
  const [text, setText] = useState("");
  const [image, setImage] = useState<Attachment | null>(null);
  const [focused, setFocused] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const sending = useRef(false);
  const canPost = text.trim().length > 0 && !pending;
  const expanded = focused || text.length > 0 || image !== null || pending || error !== null;
  const left = NOTE_MAX - text.length;

  // Object-URL previews: release one when it is replaced, removed or the composer unmounts.
  const previewUrl = image?.file ? image.url : null;
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const post = async () => {
    if (!canPost || sending.current) return;
    const body = text.trim();

    if (!connected) {
      onPosted(localNote(body, image?.url));
      setText("");
      setImage(null);
      return;
    }

    sending.current = true;
    setPending(true);
    setError(null);
    let uploaded: string | null = null;
    try {
      if (image?.file) {
        const upload = await uploadCover(image.file);
        if (!upload.ok) {
          setError(upload.error);
          return;
        }
        uploaded = upload.path;
      }
      const result = await createNote({ text: body, image: uploaded });
      if (!result.ok) {
        // The note was not saved, so the file we just uploaded would be an orphan.
        if (uploaded) void removeUploadedCover(uploaded);
        setError(result.error);
        return;
      }
      onPosted({
        id: result.id,
        kind: "note",
        publishedAt: result.publishedAt,
        tags: [],
        likes: 0,
        comments: 0,
        views: 0,
        text: result.text,
        ...(result.image ? { image: result.image } : {}),
      });
      setText("");
      setImage(null);
    } catch {
      if (uploaded) void removeUploadedCover(uploaded);
      setError(NETWORK_ERROR);
    } finally {
      sending.current = false;
      setPending(false);
    }
  };

  const addImage = () => {
    if (connected) {
      fileRef.current?.click();
      return;
    }
    setImage({ url: SAMPLE_IMAGES[imageIndex % SAMPLE_IMAGES.length], file: null });
    setImageIndex((i) => i + 1);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const checked = validateImageFile(file);
    if (!checked.ok) {
      setError(checked.error);
      return;
    }
    setError(null);
    setImage({ url: URL.createObjectURL(file), file });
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
            readOnly={pending}
            onChange={(e) => {
              setText(e.target.value);
              setError(null);
            }}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void post();
              }
            }}
            className="field-sizing-content block max-h-60 min-h-0 w-full resize-none bg-transparent py-1.5 text-[15px] leading-6 text-foreground outline-none placeholder:text-muted-foreground/70"
          />
        </div>
        {connected ? <input ref={fileRef} type="file" accept={COVER_ACCEPT} onChange={onFile} className="hidden" aria-hidden="true" tabIndex={-1} /> : null}
        <button
          type="button"
          title="Add a photo"
          aria-label="Add a photo"
          disabled={pending}
          onClick={addImage}
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center self-start rounded-full text-primary transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-40"
        >
          <ImageAddIcon className="h-5 w-5" />
        </button>
      </div>

      {image ? (
        <div className="px-3.5 pb-3 sm:pl-[3.75rem]">
          <div className="relative aspect-[16/10] w-40 overflow-hidden rounded-xl border border-border bg-muted/30">
            {image.file ? (
              // eslint-disable-next-line @next/next/no-img-element -- local upload preview (blob: URL), which next/image cannot optimise
              <img alt="" src={image.url} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <CoverImage alt="" src={image.url} fill sizes="160px" className="object-cover" />
            )}
            <button
              type="button"
              aria-label="Remove photo"
              disabled={pending}
              onClick={() => setImage(null)}
              className="absolute top-1.5 right-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/75 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}

      {expanded ? (
        <div className="flex items-center justify-end gap-3 border-t border-border/60 px-3.5 py-2">
          {error ? (
            <span role="alert" className="mr-auto min-w-0 text-[12px] leading-4 font-semibold text-destructive">
              {error}
            </span>
          ) : null}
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
            onClick={() => void post()}
            disabled={!canPost}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-primary px-4 text-[12.5px] font-semibold text-primary-foreground transition-[filter,opacity] hover:brightness-95 disabled:cursor-default disabled:opacity-40"
          >
            {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.4} aria-hidden="true" /> : null}
            {pending ? "Posting…" : "Post note"}
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** The local demo's note: an id that starts with `local-` (no page, see note/links.ts), a sample photo at most. */
function localNote(text: string, image?: string): Note {
  return {
    id: `local-${Date.now()}`,
    kind: "note",
    publishedAt: new Date().toISOString(),
    tags: [],
    likes: 0,
    comments: 0,
    views: 0,
    text,
    ...(image ? { image } : {}),
  };
}
