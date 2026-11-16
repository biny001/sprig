"use client";

import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { useState } from "react";
import { formatCount, formatShortDate } from "@/components/feed/format";
import { LikeIcon } from "@/components/icons/brand-icons";
import { CommentIcon } from "@/components/icons/feed-icons";
import { isLocalNote, noteHref, noteTitle } from "@/components/note/links";
import type { Note } from "@/lib/blog/types";
import { useViewer } from "@/lib/viewer-context";
import { Composer, type NoteDraft } from "./composer";

/**
 * The home page's margin column of quick notes: one card, one row per note, each linking to its page (/n/[id]).
 * The author gets the composer on top; notes posted there stay client-side until Phase 2 persists them.
 */
export function NotesColumn({ notes }: { notes: Note[] }) {
  const { viewer, role, ready } = useViewer();
  const [localNotes, setLocalNotes] = useState<Note[]>([]);
  const all = [...localNotes, ...notes];

  const onPost = (draft: NoteDraft) => {
    const note: Note = {
      id: `local-${Date.now()}`,
      kind: "note",
      publishedAt: new Date().toISOString(),
      tags: [],
      likes: 0,
      comments: 0,
      views: 0,
      text: draft.text,
      image: draft.image,
    };
    setLocalNotes((prev) => [note, ...prev]);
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

      {ready && role === "author" && viewer ? (
        <div className="mt-3">
          <Composer name={viewer.name} onPost={onPost} />
        </div>
      ) : null}

      <ol className="mt-3 divide-y divide-border/70 overflow-hidden rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)]">
        {all.map((note) => (
          <NoteRow key={note.id} note={note} />
        ))}
      </ol>
    </section>
  );
}

function NoteRow({ note }: { note: Note }) {
  const linked = !isLocalNote(note);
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
      </div>
    </li>
  );
}
