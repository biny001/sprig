import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Comments } from "@/components/article/comments";
import { ViewTracker } from "@/components/article/view-tracker";
import { noteTitle } from "@/components/note/links";
import { LatestArticleCard, MoreNotes } from "@/components/note/more-notes";
import { NoteDetail } from "@/components/note/note-detail";
import { ReadingLayout } from "@/components/article/reading-layout";
import { pickTrending, TrendingList } from "@/components/article/trending-list";
import { getArticles, getAuthor, getComments, getNote, getNotes } from "@/lib/blog/data";
import type { Note } from "@/lib/blog/types";

type Props = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  const notes = await getNotes();
  return notes.map((n) => ({ id: n.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const [note, author] = await Promise.all([getNote(id), getAuthor()]);
  if (!note) return { title: "Note not found" };
  const title = noteTitle(note.text);
  return {
    title,
    description: note.text,
    authors: [{ name: author.name }],
    openGraph: {
      type: "article",
      title,
      description: note.text,
      publishedTime: note.publishedAt,
      ...(note.image ? { images: [note.image] } : {}),
    },
  };
}

/** Up to 3 other notes: shared topics first, then newest. */
function pickMore(all: Note[], current: Note) {
  const shared = (n: Note) => n.tags.filter((t) => current.tags.includes(t)).length;
  return all
    .filter((n) => n.id !== current.id)
    .sort((a, b) => shared(b) - shared(a) || b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 3);
}

export default async function NotePage({ params }: Props) {
  const { id } = await params;
  const note = await getNote(id);
  if (!note) notFound();

  const [notes, articles, comments] = await Promise.all([getNotes(), getArticles(), getComments(note.id)]);
  const more = pickMore(notes, note);
  const latest = articles[0];

  return (
    <ReadingLayout rail={<TrendingList articles={pickTrending(articles)} />} className="pt-4 pb-16 sm:pt-10 md:pb-24">
      <div className="space-y-6">
        <NoteDetail note={note} />
        <ViewTracker postId={note.id} />
        <Comments postId={note.id} initial={comments} total={Math.max(note.comments, comments.length)} />
        <MoreNotes notes={more} />
        {latest ? <LatestArticleCard article={latest} /> : null}
      </div>
    </ReadingLayout>
  );
}
