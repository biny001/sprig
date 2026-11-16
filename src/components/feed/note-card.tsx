import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { isLocalNote, noteHref, noteTitle } from "@/components/note/links";
import type { Note } from "@/lib/blog/types";
import { cn } from "@/lib/utils";
import { mediaFrameClass, postCardClass } from "./article-card";
import { PostActions } from "./post-actions";
import { PostHeader, TagChips } from "./post-header";

/**
 * Quick note card: same header + actions as articles, a 15px text body and an optional image (no overlay).
 * Like ArticleCard, the whole card links to the note's page (/n/[id]) via a stretched link; nested links and buttons
 * opt back in with `pointer-events-auto`. Composer notes (client-only, no page yet) render without the link.
 */
export function NoteCard({ note }: { note: Note }) {
  const linked = !isLocalNote(note);
  return (
    <li id={`post-${note.id}`} className={postCardClass}>
      {linked ? (
        <Link
          href={noteHref(note)}
          aria-label={`Note: ${noteTitle(note.text, 80)}`}
          className="absolute inset-0 z-0 rounded-[inherit] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        />
      ) : null}
      <div className={cn("relative z-[1] px-4 pt-4 pb-3.5 sm:px-4 sm:pt-4 sm:pb-3 max-sm:pt-3.5 max-sm:pb-1", linked && "pointer-events-none")}>
        <PostHeader publishedAt={note.publishedAt} tag={note.tags[0]} />
        <p className="mt-3 text-[15px] leading-[1.5] font-normal tracking-normal break-words whitespace-pre-line text-foreground [overflow-wrap:anywhere] sm:mt-3.5">
          {note.text}
        </p>
        {note.image ? (
          <div className="mt-3">
            <div className={cn(mediaFrameClass, linked && "transition-opacity group-hover:opacity-[0.97]")}>
              <CoverImage alt="" src={note.image} fill sizes="(min-width: 640px) 600px, 100vw" className="object-cover" />
            </div>
          </div>
        ) : null}
        <TagChips tags={note.tags} />
      </div>

      <PostActions post={note} />
    </li>
  );
}
