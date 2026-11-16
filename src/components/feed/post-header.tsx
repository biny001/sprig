import Link from "next/link";
import { AuthorBadge } from "@/components/icons/brand-icons";
import { author, topics } from "@/lib/blog/data";
import { AuthorAvatar } from "./feed-avatar";
import { RelativeTime } from "./relative-time";

export const topicLabel = (slug: string) => topics.find((t) => t.slug === slug)?.label ?? slug;

// Interactive bits carry `pointer-events-auto` so they stay clickable above a card's stretched link.
const pillClass =
  "ml-2 inline-flex shrink-0 items-center rounded-full bg-primary/10 px-1.5 text-[11px] leading-4 font-semibold text-primary sm:text-[10.5px]";

/** Post header: author avatar, name + author badge, @handle, age, and a series/topic pill. */
export function PostHeader({ publishedAt, series, tag }: { publishedAt: string; series?: string; tag?: string }) {
  return (
    <header className="flex items-center gap-3">
      <div className="shrink-0">
        <Link href="/about" aria-label={author.name} className="pointer-events-auto block h-10 w-10 shrink-0">
          <AuthorAvatar className="h-full w-full" />
        </Link>
      </div>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-[15px] font-semibold tracking-[-0.01em] text-foreground sm:text-[14.5px]">
          <Link className="pointer-events-auto truncate hover:underline" href="/about">
            {author.name}
          </Link>
          <span title="Author" className="inline-flex shrink-0 items-center justify-center">
            <AuthorBadge className="h-3.5 w-3.5 shrink-0" />
          </span>
          <span className="truncate text-[13px] font-normal text-muted-foreground sm:text-[11.5px]">@{author.handle}</span>
        </p>
        <p className="mt-px flex items-center text-[12.5px] leading-4 text-muted-foreground tabular-nums sm:text-[11px]">
          <RelativeTime iso={publishedAt} />
          {series ? (
            <span className={pillClass} title={`Series: ${series}`}>
              {series}
            </span>
          ) : tag ? (
            <Link href={`/t/${tag}`} className={`pointer-events-auto transition-colors hover:bg-primary/15 ${pillClass}`}>
              {topicLabel(tag)}
            </Link>
          ) : null}
        </p>
      </div>
    </header>
  );
}

/** Tag chips row under the media. */
export function TagChips({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <ul className="mt-2.5 flex min-w-0 flex-wrap items-center gap-1.5" aria-label="Tags">
      {tags.map((tag) => (
        <li key={tag}>
          <Link
            href={`/t/${tag}`}
            className="pointer-events-auto inline-flex h-5 items-center rounded-[6px] bg-muted/70 px-1.5 text-[11.5px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            #{tag}
          </Link>
        </li>
      ))}
    </ul>
  );
}
