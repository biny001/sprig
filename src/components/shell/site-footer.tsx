"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";
import { siteContainerClass } from "./layout-classes";
import { useAuthor } from "./site-data";
import { Wordmark } from "./wordmark";

const links = [
  { href: "/archive", label: "Archive" },
  { href: "/topics", label: "Topics" },
  { href: "/about", label: "About" },
];

/** Site footer on every non-auth route: who writes Sprig, the reading routes, RSS and the theme switch. */
export function SiteFooter() {
  const author = useAuthor();
  return (
    <footer className="border-t border-border/60">
      <div className={cn(siteContainerClass, "flex flex-col gap-7 py-10 md:flex-row md:items-end md:justify-between md:py-12")}>
        <div className="max-w-sm">
          <Link href="/" aria-label="Sprig home" className="inline-flex rounded-lg transition-opacity hover:opacity-80">
            <Wordmark size="sm" />
          </Link>
          <p className="mt-3 text-[14px] leading-[1.55] text-muted-foreground">{author.bio}</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2.5">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className="text-[14px] font-semibold text-foreground/70 transition-colors hover:text-foreground">
              {l.label}
            </Link>
          ))}
          {/* TODO(phase 2): /rss.xml route handler. */}
          <a href="/rss.xml" className="text-[14px] font-semibold text-foreground/70 transition-colors hover:text-foreground">
            RSS feed
          </a>
        </nav>
      </div>
      <div className={cn(siteContainerClass, "flex items-center justify-between gap-4 pb-8 text-[12.5px] text-muted-foreground")}>
        <span>
          © {new Date().getUTCFullYear()} {author.name}
        </span>
        <ThemeToggle />
      </div>
    </footer>
  );
}
