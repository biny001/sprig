import Link from "next/link";
import { pickTrending, TrendingList } from "@/components/article/trending-list";
import { FeaturedStory } from "@/components/home/featured-story";
import { NotesColumn } from "@/components/home/notes-column";
import { StoryCard } from "@/components/home/story-card";
import { siteContainerClass } from "@/components/shell/layout-classes";
import { getArticles, getNotes } from "@/lib/blog/data";
import { cn } from "@/lib/utils";

/**
 * Home: the featured (newest) article as a full-width hero, then the rest of the articles as a grid beside a slim
 * column of Notes and Trending. The mobile app bar comes from the AppFrame (no swipe surface here), above the hero.
 */
export default async function Home() {
  const [articles, notes] = await Promise.all([getArticles(), getNotes()]);
  const [featured, ...more] = articles;

  return (
    <>
      <h1 className="sr-only">Sprig</h1>
      {featured ? <FeaturedStory article={featured} /> : null}

      <div className={cn(siteContainerClass, "pb-14 md:pb-20")}>
        <div className="mt-12 grid gap-12 lg:mt-16 lg:grid-cols-[minmax(0,1fr)_17rem] xl:gap-20">
          <section aria-labelledby="articles-heading" className="min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="articles-heading" className="text-[20px] leading-7 font-bold tracking-[-0.02em] text-foreground">
                More articles
              </h2>
              <Link href="/archive" className="text-[13px] font-semibold text-muted-foreground transition-colors hover:text-foreground">
                Browse the archive
              </Link>
            </div>
            <p className="mt-0.5 text-[13.5px] text-muted-foreground">Long reads, newest first.</p>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-6">
              {more.map((article, i) => (
                <StoryCard key={article.id} article={article} wide={more.length % 2 === 1 && i === more.length - 1} />
              ))}
            </ul>
          </section>

          <aside aria-label="Notes and trending" className="flex min-w-0 flex-col gap-10">
            <NotesColumn notes={notes} />
            <TrendingList articles={pickTrending(articles)} size="section" />
          </aside>
        </div>
      </div>
    </>
  );
}
