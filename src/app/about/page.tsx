import type { Metadata } from "next";
import { AboutBody } from "@/components/about/about-body";
import { AuthorProfile } from "@/components/about/author-profile";
import { LatestArticles } from "@/components/about/latest-articles";
import { TabProfileIcon } from "@/components/icons/shell-icons";
import { ContentPage } from "@/components/shell/content-page";
import { getAuthor, getPosts } from "@/lib/blog/data";
import type { Article } from "@/lib/blog/types";

export async function generateMetadata(): Promise<Metadata> {
  const author = await getAuthor();
  return { title: "About", description: author.bio };
}

// Author page (replaces round-1 /u/[handle]): who writes Sprig, what they write about, newest articles.
export default async function AboutPage() {
  const [posts, author] = await Promise.all([getPosts(), getAuthor()]);
  const articles = posts.filter((p): p is Article => p.kind === "article");
  const stats = {
    articles: articles.length,
    notes: posts.length - articles.length,
    likes: posts.reduce((n, p) => n + p.likes, 0),
  };

  return (
    <ContentPage title="About" description="The person behind Sprig" icon={<TabProfileIcon className="h-[22px] w-[22px]" />}>
      <AuthorProfile author={author} stats={stats} />
      {author.about.length ? <AboutBody author={author} /> : null}
      <LatestArticles articles={articles.slice(0, 4)} />
    </ContentPage>
  );
}
