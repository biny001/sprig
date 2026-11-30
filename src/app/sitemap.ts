// /sitemap.xml: static pages, every topic, article and note. Cached like the pages it lists; publishing a post
// revalidates the same tag. Docs: 01-app/03-api-reference/03-file-conventions/01-metadata/sitemap.md.
import type { MetadataRoute } from "next";
import { getArticles, getNotes, getTopics } from "@/lib/blog/data";
import { getSiteUrl } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = getSiteUrl();
  const [articles, notes, topics] = await Promise.all([getArticles(), getNotes(), getTopics()]);
  const newest = articles[0]?.publishedAt;

  return [
    { url: site, ...(newest ? { lastModified: newest } : {}), changeFrequency: "daily", priority: 1 },
    { url: `${site}/archive`, ...(newest ? { lastModified: newest } : {}), changeFrequency: "weekly", priority: 0.7 },
    { url: `${site}/topics`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${site}/about`, changeFrequency: "monthly", priority: 0.5 },
    ...topics.map((topic) => ({ url: `${site}/t/${topic.slug}`, changeFrequency: "weekly" as const, priority: 0.4 })),
    ...articles.map((article) => ({
      url: `${site}/p/${article.slug}`,
      lastModified: article.publishedAt,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...notes.map((note) => ({
      url: `${site}/n/${note.id}`,
      lastModified: note.publishedAt,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
