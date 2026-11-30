// The note on its own page (/n/[id]): the feed card's chrome, larger. Author row with the author badge, full date +
// time, 18px text, optional image in the feed's media frame, tag chips, then the article page's action bar.
import { CoverImage } from "@/components/media/cover-image";
import Link from "next/link";
import { ChartNoAxesColumn } from "lucide-react";
import { BookmarkButton, CommentButton, LikeButton, ShareButton } from "@/components/feed/post-actions";
import { AuthorAvatar } from "@/components/feed/feed-avatar";
import { formatCount } from "@/components/feed/format";
import { mediaFrameClass } from "@/components/feed/article-card";
import { TagChips } from "@/components/feed/post-header";
import { AuthorBadge } from "@/components/icons/brand-icons";
import { TopicLabel } from "@/components/shell/site-data";
import { getAuthor } from "@/lib/blog/data";
import type { Note } from "@/lib/blog/types";
import { noteHref, noteTitle } from "./links";
import { NoteTimestamp } from "./note-timestamp";

/** Async Server Component: reads the author from the cached getter (no cookies, the page stays static). */
export async function NoteDetail({ note }: { note: Note }) {
  const author = await getAuthor();
  const topic = note.tags[0];
  return (
    <article className="relative rounded-2xl border border-border bg-card shadow-[0_2px_0_var(--border-shadow)] max-sm:-mx-4 max-sm:rounded-none max-sm:border-0 max-sm:bg-background max-sm:shadow-none">
      <h1 className="sr-only">Note by {author.name}</h1>
      <div className="px-4 pt-4 pb-4 sm:px-5 sm:pt-5">
        <header className="flex items-center gap-3">
          <Link href="/about" aria-label={author.name} className="shrink-0">
            <AuthorAvatar className="h-11 w-11 [&>span]:text-[17px]" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 truncate text-[15.5px] font-semibold tracking-[-0.01em] text-foreground sm:text-[15px]">
              <Link href="/about" className="truncate hover:underline">
                {author.name}
              </Link>
              <span title="Author" className="inline-flex shrink-0 items-center justify-center">
                <AuthorBadge className="h-[15px] w-[15px] shrink-0" />
              </span>
              <span className="truncate text-[13px] font-normal text-muted-foreground sm:text-[12px]">@{author.handle}</span>
            </p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] leading-4 text-muted-foreground tabular-nums sm:text-[12px]">
              <NoteTimestamp iso={note.publishedAt} />
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1" title={`${note.views} views`}>
                <ChartNoAxesColumn className="h-3.5 w-3.5" strokeWidth={2.4} aria-hidden="true" />
                {formatCount(note.views)}
              </span>
            </p>
          </div>
          {topic ? (
            <Link
              href={`/t/${topic}`}
              className="inline-flex h-6 shrink-0 items-center rounded-full bg-primary/10 px-2.5 text-[11.5px] font-bold tracking-tight text-primary transition-colors hover:bg-primary/15"
            >
              <TopicLabel slug={topic} />
            </Link>
          ) : null}
        </header>

        <p className="mt-4 text-[18px] leading-[1.55] font-normal tracking-[-0.005em] text-pretty break-words whitespace-pre-line text-foreground [overflow-wrap:anywhere] sm:mt-[18px]">
          {note.text}
        </p>

        {note.image ? (
          <div className="mt-4">
            <div className={mediaFrameClass}>
              <CoverImage alt="" src={note.image} fill sizes="(min-width: 768px) 672px, 100vw" className="object-cover" />
            </div>
          </div>
        ) : null}

        <TagChips tags={note.tags} />
      </div>

      {/* Same row as the article page's action bar (resting state); a note is short, so it doesn't need to stick. */}
      <div className="border-t border-border/60 sm:rounded-b-2xl">
        <div className="flex items-center gap-1 px-2 py-1.5 sm:px-3 sm:py-2">
          <LikeButton postId={note.id} count={note.likes} />
          <CommentButton count={note.comments} href="#comments" />
          <span className="flex-1" />
          <BookmarkButton postId={note.id} />
          <ShareButton path={noteHref(note)} title={noteTitle(note.text, 80)} />
        </div>
      </div>
    </article>
  );
}
