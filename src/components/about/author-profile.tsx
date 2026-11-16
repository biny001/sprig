import { ArrowUpRight, CalendarDays, FileText, MapPin, StickyNote } from "lucide-react";
import { AuthorBadge, LikeIcon } from "@/components/icons/brand-icons";
import { MailIcon, RssIcon } from "@/components/icons/shell-icons";
import { RailAvatar } from "@/components/rail/rail-avatar";
import type { Author } from "@/lib/blog/types";
import { AuthorActions } from "./author-actions";

const joinedFormat = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

function LinkIcon({ label }: { label: string }) {
  const l = label.toLowerCase();
  if (l.includes("rss")) return <RssIcon className="h-3.5 w-3.5 shrink-0 text-primary" />;
  if (l.includes("newsletter") || l.includes("mail")) return <MailIcon className="h-3.5 w-3.5 shrink-0 text-primary" />;
  return <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={2.4} />;
}

/** Big author card at the top of /about: avatar, name + badge, handle, bio, facts, links and a stats row. */
export function AuthorProfile({
  author,
  stats,
}: {
  author: Author;
  stats: { articles: number; notes: number; likes: number };
}) {
  const cells = [
    { label: stats.articles === 1 ? "Article" : "Articles", value: stats.articles, icon: <FileText className="h-4 w-4 text-(--color-zap)" strokeWidth={2.2} /> },
    { label: stats.notes === 1 ? "Note" : "Notes", value: stats.notes, icon: <StickyNote className="h-4 w-4 text-(--color-streak)" strokeWidth={2.2} /> },
    { label: "Likes", value: stats.likes, icon: <LikeIcon className="h-4 w-4 text-primary" /> },
  ];

  return (
    <section
      aria-label={`About ${author.name}`}
      className="relative overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-[0_2px_0_var(--border-shadow)]"
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-28"
        style={{ background: "linear-gradient(180deg, color-mix(in oklab, var(--primary) 12%, transparent), transparent)" }}
      />
      <div className="relative px-4 pb-4 pt-5 sm:px-5">
        <div className="flex items-start gap-4">
          <RailAvatar name={author.name} label={author.initial} className="size-[72px] sm:size-20 [&>span]:text-[30px] sm:[&>span]:text-[34px]" />
          <div className="min-w-0 flex-1 pt-1.5">
            <h2 className="flex min-w-0 items-center gap-1.5 text-[21px] font-extrabold leading-7 tracking-tight text-foreground sm:text-[22px]">
              <span className="truncate">{author.name}</span>
              <AuthorBadge className="h-[18px] w-[18px] shrink-0" />
            </h2>
            <p className="truncate text-[13.5px] text-muted-foreground">@{author.handle}</p>
          </div>
          <div className="pt-2.5">
            <AuthorActions />
          </div>
        </div>

        <p className="mt-4 text-[15px] leading-relaxed text-foreground">{author.bio}</p>

        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted-foreground">
          {author.location ? (
            <li className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 shrink-0" strokeWidth={2} />
              {author.location}
            </li>
          ) : null}
          <li className="flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 shrink-0" strokeWidth={2} />
            Writing since {joinedFormat.format(new Date(author.joinedAt))}
          </li>
        </ul>

        {author.links.length ? (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {author.links.map((l) => (
              <a
                key={l.label}
                href={l.href}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-[12.5px] font-bold tracking-tight text-foreground shadow-[0_2px_0_var(--border-shadow)] transition-all hover:border-foreground/15 active:translate-y-0.5 active:shadow-none"
              >
                <LinkIcon label={l.label} />
                {l.label}
              </a>
            ))}
          </div>
        ) : null}
      </div>

      <dl className="relative grid grid-cols-3 border-t border-border/60">
        {cells.map((c, i) => (
          <div key={c.label} className={i ? "border-l border-border/60" : undefined}>
            <div className="flex flex-col-reverse items-center gap-0.5 px-2 py-3">
              <dt className="text-[11.5px] font-medium text-muted-foreground">{c.label}</dt>
              <dd className="flex items-center gap-1.5 text-[18px] font-extrabold leading-6 tracking-tight text-foreground tabular-nums">
                {c.icon}
                {c.value.toLocaleString("en-US")}
              </dd>
            </div>
          </div>
        ))}
      </dl>
    </section>
  );
}
