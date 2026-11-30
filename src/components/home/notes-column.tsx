"use client";

import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { Loader2, Pencil, Trash2, X } from "lucide-react";
import { useState } from "react";
import { formatCount, formatShortDate } from "@/components/feed/format";
import { LikeIcon } from "@/components/icons/brand-icons";
import { CommentIcon } from "@/components/icons/feed-icons";
import { isLocalNote, noteHref, noteTitle } from "@/components/note/links";
import { toast } from "@/components/shell/toast";
import { deleteNote, updateNote } from "@/lib/blog/actions-author";
import { NOTE_MAX } from "@/lib/blog/author-rules";
import type { Note } from "@/lib/blog/types";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { cn } from "@/lib/utils";
import { useViewer } from "@/lib/viewer-context";
import { Composer } from "./composer";

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again.";

/** Saves an edit. Resolves null on success, or the message to show the author. */
type EditNote = (note: Note, text: string, removeImage: boolean) => Promise<string | null>;

/**
 * The home page's margin column of quick notes: one card, one row per note, each linking to its page (/n/[id]).
 * The author gets the composer on top and edit + delete controls on each note. Connected, all of it goes through Server
 * Actions and the page re-renders with the saved list; not connected (local demo) a posted note lives in this component
 * only, and can be deleted but not edited.
 */
export function NotesColumn({ notes }: { notes: Note[] }) {
  const { viewer, role, ready } = useViewer();
  const connected = isSupabaseConfigured();
  const [posted, setPosted] = useState<Note[]>([]);
  const [removed, setRemoved] = useState<ReadonlySet<string>>(new Set());
  // What the author just saved, shown at once; the re-rendered page then brings the same values from the database.
  const [edits, setEdits] = useState<Readonly<Record<string, { text: string; imageRemoved: boolean }>>>({});
  const isAuthor = ready && role === "author" && viewer !== null;

  // A note we just posted shows at once; when the re-rendered page brings the saved copy, that one wins (no duplicate).
  const saved = new Set(notes.map((note) => note.id));
  const all = [...posted.filter((note) => !saved.has(note.id)), ...notes]
    .filter((note) => !removed.has(note.id))
    .map((note) => {
      const edit = edits[note.id];
      if (!edit) return note;
      const next: Note = { ...note, text: edit.text };
      if (edit.imageRemoved) delete next.image;
      return next;
    });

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
      toast(NETWORK_ERROR, { error: true });
      return false;
    }
    setRemoved((prev) => new Set(prev).add(note.id));
    toast("Note deleted");
    return true;
  };

  const onEdit: EditNote = async (note, text, removeImage) => {
    try {
      const result = await updateNote(note.id, { text, removeImage });
      if (!result.ok) return result.error;
      setEdits((prev) => ({ ...prev, [note.id]: { text: result.text, imageRemoved: result.image === null } }));
      toast("Note updated");
      return null;
    } catch {
      return NETWORK_ERROR;
    }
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
          <NoteRow
            key={note.id}
            note={note}
            onDelete={isAuthor && (connected || isLocalNote(note)) ? onDelete : undefined}
            onEdit={isAuthor && connected && !isLocalNote(note) ? onEdit : undefined}
          />
        ))}
      </ol>
    </section>
  );
}

const smallButton =
  "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full px-2.5 text-[12px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const iconButton = "flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors";

function NoteRow({ note, onDelete, onEdit }: { note: Note; onDelete?: (note: Note) => Promise<boolean>; onEdit?: EditNote }) {
  const linked = !isLocalNote(note);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [dropImage, setDropImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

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

  const startEdit = () => {
    setDraft(note.text);
    setDropImage(false);
    setEditError(null);
    setConfirming(false);
    setEditing(true);
  };

  const cancelEdit = () => {
    if (!saving) setEditing(false);
  };

  const saveEdit = async () => {
    if (!onEdit || saving) return;
    const text = draft.trim();
    if (!text) {
      setEditError("Write something first.");
      return;
    }
    if (text === note.text.trim() && !dropImage) {
      setEditing(false);
      return;
    }
    setSaving(true);
    setEditError(null);
    const error = await onEdit(note, text, dropImage);
    setSaving(false);
    if (error) setEditError(error);
    else setEditing(false);
  };

  return (
    <li className="relative px-4 py-3.5 transition-colors hover:bg-muted/40">
      {linked && !editing ? (
        <Link
          href={noteHref(note)}
          aria-label={`Note: ${noteTitle(note.text, 80)}`}
          className="absolute inset-0 z-[1] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        />
      ) : null}

      {editing ? (
        <div className="relative z-[2]" onKeyDown={(e) => e.key === "Escape" && cancelEdit()}>
          <textarea
            aria-label="Edit note"
            autoFocus
            rows={2}
            maxLength={NOTE_MAX}
            value={draft}
            readOnly={saving}
            onChange={(e) => {
              setDraft(e.target.value);
              setEditError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                void saveEdit();
              }
            }}
            className="field-sizing-content block max-h-60 min-h-[3.5rem] w-full resize-none rounded-xl border border-border bg-background px-3 py-2 text-[14.5px] leading-[1.55] text-foreground outline-none focus-visible:border-primary"
          />
          {note.image ? (
            dropImage ? (
              <p className="mt-2 flex items-center gap-2 text-[12.5px] text-muted-foreground">
                The photo will be removed.
                <button type="button" disabled={saving} onClick={() => setDropImage(false)} className="font-bold text-foreground underline underline-offset-2 disabled:opacity-50">
                  Keep it
                </button>
              </p>
            ) : (
              <div className="relative mt-2 size-16 overflow-hidden rounded-lg bg-muted/30">
                <CoverImage alt="" src={note.image} fill sizes="64px" className="object-cover" />
                <button
                  type="button"
                  aria-label="Remove photo"
                  disabled={saving}
                  onClick={() => setDropImage(true)}
                  className="absolute top-1 right-1 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/75 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <X className="h-3 w-3" strokeWidth={2.4} aria-hidden="true" />
                </button>
              </div>
            )
          ) : null}
          <div className="mt-2.5 flex items-center justify-end gap-2">
            {editError ? (
              <span role="alert" className="mr-auto min-w-0 text-[12px] leading-4 font-semibold text-destructive">
                {editError}
              </span>
            ) : null}
            <span
              aria-live="polite"
              className={cn("text-[12px] font-semibold tabular-nums", NOTE_MAX - draft.length <= 20 ? "text-destructive" : "text-muted-foreground")}
              title="Characters left"
            >
              {draft.length}/{NOTE_MAX}
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={cancelEdit}
              className={cn(smallButton, "border border-border bg-card text-foreground hover:border-foreground/15")}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving || draft.trim().length === 0}
              onClick={() => void saveEdit()}
              className={cn(smallButton, "bg-primary text-primary-foreground hover:brightness-95")}
            >
              {saving ? <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2.6} aria-hidden="true" /> : null}
              Save
            </button>
          </div>
        </div>
      ) : (
        <>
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
            {onDelete || onEdit ? (
              // z-[2]: above the row's full-cover link (z-[1]) so the controls are clickable.
              <span className="relative z-[2] ml-auto flex items-center gap-1.5" onKeyDown={(e) => e.key === "Escape" && !deleting && setConfirming(false)}>
                {confirming ? (
                  <>
                    <span className="font-semibold text-foreground">Delete?</span>
                    <button
                      type="button"
                      autoFocus
                      disabled={deleting}
                      onClick={() => setConfirming(false)}
                      className={cn(smallButton, "border border-border bg-card text-foreground hover:border-foreground/15")}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void confirmDelete()}
                      className={cn(smallButton, "bg-destructive text-destructive-foreground hover:brightness-95 disabled:opacity-60")}
                    >
                      {deleting ? <Loader2 className="h-3 w-3 animate-spin" strokeWidth={2.6} aria-hidden="true" /> : null}
                      Yes
                    </button>
                  </>
                ) : (
                  <>
                    {onEdit ? (
                      <button type="button" aria-label="Edit note" title="Edit note" onClick={startEdit} className={cn(iconButton, "hover:bg-muted hover:text-foreground")}>
                        <Pencil className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    ) : null}
                    {onDelete ? (
                      <button
                        type="button"
                        aria-label="Delete note"
                        title="Delete note"
                        onClick={() => setConfirming(true)}
                        className={cn(iconButton, "hover:bg-destructive/10 hover:text-destructive")}
                      >
                        <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                      </button>
                    ) : null}
                  </>
                )}
              </span>
            ) : null}
          </div>
        </>
      )}
    </li>
  );
}
