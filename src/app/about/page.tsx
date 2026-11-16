import type { Metadata } from "next";
import { AboutBody } from "@/components/about/about-body";
import { AuthorProfile } from "@/components/about/author-profile";
import { LatestArticles } from "@/components/about/latest-articles";
import { TabProfileIcon } from "@/components/icons/shell-icons";
import { ContentPage } from "@/components/shell/content-page";
import { author, getPosts } from "@/lib/blog/data";
import type { Article } from "@/lib/blog/types";

export const metadata: Metadata = { title: "About", description: author.bio };

// Author page (replaces round-1 /u/[handle]): who writes Sprig, what they write about, newest articles.
export default async function AboutPage() {
  const posts = await getPosts();
  const articles = posts.filter((p): p is Article => p.kind === "article");
  const stats = {
    articles: articles.length,
    notes: posts.length - articles.length,
    likes: posts.reduce((n, p) => n + p.likes, 0),
  };

  return (
    <ContentPage title="About" description="The person behind Sprig" icon={<TabProfileIcon className="h-[22px] w-[22px]" />}>
      <AuthorProfile author={author} stats={stats} />
      <AboutBody author={author} />
      <LatestArticles articles={articles.slice(0, 4)} />
    </ContentPage>
  );
}
