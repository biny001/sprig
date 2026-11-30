"use client";

import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { formatCount, formatShortDate } from "@/components/feed/format";
import { LikeIcon } from "@/components/icons/brand-icons";
import { CommentIcon } from "@/components/icons/feed-icons";
import { isLocalNote, noteHref, noteTitle } from "@/components/note/links";
import { toast } from "@/components/shell/toast";
import { deleteNote } from "@/lib/blog/actions-author";
import type { Note } from "@/lib/blog/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useViewer } from "@/lib/viewer-context";
import { Composer } from "./composer";

/**
 * The home page's margin column of quick notes: one card, one row per note, each linking to its page (/n/[id]).
 * The author gets the composer on top and a delete control on each note. Connected, both go through Server Actions and
 * the page re-renders with the saved list; not connected (local demo) a posted note lives in this component only.
 */
export function NotesColumn({ notes }: { notes: Note[] }) {
  const { viewer, role, ready } = useViewer();
  const connected = isSupabaseConfigured();
  const [posted, setPosted] = useState<Note[]>([]);
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  const isAuthor = ready && role === "author" && viewer !== null;

  // A note we just posted shows at once; when the re-rendered page brings the saved copy, that one wins (no duplicate).
  const saved = new Set(notes.map((note) => note.id));
  const all = [...posted.filter((note) => !saved.has(note.id)), ...notes].filter((note) => !removed.has(note.id));

  const onPosted = (note: Note) => setPosted((prev) => [note, ...prev]);

  /** Resolves true when the note is gone. Deleting is hidden in the demo for the built-in sample notes (nothing to delete). */
  const onDelete = async (note: Note): Promise<boolean> => {
    if (isLocalNote(note)) {
      setPosted((prev) => prev.filter((n) => n.id !== note.id));
      return true;
    }
    try {
      const result = await deleteNote(note.id);
      if (!result.ok) {
        toast(result.error, { error: true });
        return false;
      }
    } catch {
      toast("Couldn't reach the server. Check your connection and try again.", { error: true });
      return false;
    }
    setRemoved((prev) => new Set(prev).add(note.id));
    toast("Note deleted");
    return true;
  };

  return (
    <section aria-labelledby="notes-heading">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="notes-heading" className="text-[20px] leading-7 font-bold tracking-[-0.02em] text-foreground">
          Notes
        </h2>
        <Link href="/archive" className="text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground">
          All notes
        </Link>
      </div>
      <p className="mt-0.5 text-[13.5px] text-muted-foreground">Quick thoughts between articles.</p>

      {isAuthor ? (
        <div className="mt-3">
          <Composer name={viewer.name} onPosted={onPosted} />
        </div>
      ) : null}

      <ol className="mt-3 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]">
        {all.map((note) => (
          <NoteRow key={note.id} note={note} onDelete={isAuthor && (connected || isLocalNote(note)) ? onDelete : undefined} />
        ))}
      </ol>
    </section>
  );
}

function NoteRow({ note, onDelete }: { note: Note; onDelete?: (note: Note) => Promise<boolean> }) {
  const linked = !isLocalNote(note);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const confirmDelete = async () => {
    if (!onDelete || deleting) return;
    setDeleting(true);
    const gone = await onDelete(note);
    // Gone: the row unmounts. Failed: keep it and let the author try again.
    if (!gone) {
      setDeleting(false);
      setConfirming(false);
    }
  };

  return (
    <li className="relative px-4 py-3.5 transition-colors hover:bg-muted/40">
      {linked ? (
        <Link
          href={noteHref(note)}
          aria-label={`Note: ${noteTitle(note.text, 80)}`}
          className="absolute inset-0 z-[1] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        />
      ) : null}
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 line-clamp-5 text-[14.5px] leading-[1.55] break-words whitespace-pre-line text-foreground [overflow-wrap:anywhere]">{note.text}</p>
        {note.image ? (
          <span className="relative mt-0.5 size-16 shrink-0 overflow-hidden rounded-lg bg-muted/30">
            <CoverImage alt="" src={note.image} fill sizes="64px" className="object-cover" />
          </span>
        ) : null}
      </div>
      <div className="mt-2.5 flex items-center gap-4 text-[12.5px] text-muted-foreground tabular-nums">
        <time dateTime={note.publishedAt}>{formatShortDate(note.publishedAt)}</time>
        <span className="inline-flex items-center gap-1" title={`${note.likes} likes`}>
          <LikeIcon className="h-4 w-4" />
          {formatCount(note.likes)}
        </span>
        <span className="inline-flex items-center gap-1" title={`${note.comments} comments`}>
          <CommentIcon className="h-4 w-4" />
          {note.comments}
        </span>
        {onDelete ? (
          // z-[2]: above the row's full-cover link (z-[1]) so the control is clickable.
          <span className="relative z-[2] ml-auto flex items-center gap-1.5" onKeyDown={(e) => e.key === "Escape" && !deleting && setConfirming(false)}>
            {confirming ? (
              <>
                <span className="font-semibold text-foreground">Delete?</span>
                <button
                  type="button"
                  autoFocus
                  disabled={deleting}
                  onClick={() => setConfirming(false)}
                  className="inline-flex h-6 cursor-pointer items-center rounded-full border border-border bg-card px-2.5 text-[12px] font-bold text-foreground transition-colors hover:border-foreground/15 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  No
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => void confirmDelete()}
                  className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-full bg-destructive px-2.5 text-[12px] font-bold text-destructive-foreground transition-[filter] hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {deleting ? <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2.6} aria-hidden="true" /> : null}
                  Yes
                </button>
              </>
            ) : (
              <button
                type="button"
                aria-label="Delete note"
                title="Delete note"
                onClick={() => setConfirming(true)}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            )}
          </span>
        ) : null}
      </div>
    </li>
  );
}
