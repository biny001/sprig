import Link from "next/link";
import { AuthorActions } from "@/components/about/author-actions";
import { AuthorBadge } from "@/components/icons/brand-icons";
import { RailAvatar } from "@/components/rail/rail-avatar";
import { getAuthor } from "@/lib/blog/data";

/** "Written by" box at the end of an article: who wrote it, the short bio, Subscribe (or Write) and About. */
export async function AuthorBox() {
  const author = await getAuthor();
  return (
    <section aria-label={`About ${author.name}`} className="flex gap-4 rounded-2xl border border-border bg-card p-5 shadow-[0_2px_0_var(--border-shadow)] sm:gap-5 sm:p-6">
      <Link href="/about" aria-label={author.name} className="shrink-0 self-start rounded-full transition-transform hover:-translate-y-0.5">
        <RailAvatar name={author.name} label={author.initial} className="h-14 w-14 [&>span]:text-[22px]" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] text-muted-foreground">Written by</p>
        <p className="mt-0.5 flex items-center gap-1.5 text-[19px] leading-tight font-bold tracking-[-0.02em] text-foreground">
          <Link href="/about" className="hover:underline">
            {author.name}
          </Link>
          <AuthorBadge className="h-4 w-4 shrink-0" />
        </p>
        <p className="mt-2 text-[15px] leading-[1.55] text-muted-foreground">{author.bio}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <AuthorActions />
          <Link
            href="/about"
            className="inline-flex h-9 items-center rounded-full border border-border bg-card px-4 text-[13.5px] font-bold tracking-tight text-foreground shadow-[0_2px_0_var(--border-shadow)] transition-all hover:border-foreground/15 active:translate-y-0.5 active:shadow-none"
          >
            About {author.name.split(" ")[0]}
          </Link>
        </div>
      </div>
    </section>
  );
}
