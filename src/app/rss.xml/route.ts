// RSS 2.0 feed of published articles (the "RSS feed" links in the nav and on /about point here).
// Statically generated and refreshed with the same tags as the pages: publishing revalidates it, and
// `revalidate` is the safety net. Docs: 01-app/01-getting-started/15-route-handlers.md (caching GET handlers).
import { getArticles, getAuthor, getTopics } from "@/lib/blog/data";
import { getSiteUrl } from "@/lib/site";

export const dynamic = "force-static";
export const revalidate = 3600;

const FEED_SIZE = 50;

// XML 1.0 forbids most control characters outright (even escaped), so drop them before escaping the five entities.
const xml = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const rfc822 = (iso: string) => new Date(iso).toUTCString();

export async function GET() {
  const site = getSiteUrl();
  const [articles, topics, author] = await Promise.all([getArticles(), getTopics(), getAuthor()]);
  const labels = new Map(topics.map((topic) => [topic.slug, topic.label]));
  const items = articles.slice(0, FEED_SIZE);
  const lastBuild = items[0]?.publishedAt;

  const itemXml = items.map((article) => {
    const link = `${site}/p/${article.slug}`;
    const categories = article.tags.map((tag) => `      <category>${xml(labels.get(tag) ?? tag)}</category>`);
    return [
      "    <item>",
      `      <title>${xml(article.title)}</title>`,
      `      <link>${xml(link)}</link>`,
      `      <guid isPermaLink="true">${xml(link)}</guid>`,
      `      <pubDate>${rfc822(article.publishedAt)}</pubDate>`,
      `      <dc:creator>${xml(author.name)}</dc:creator>`,
      ...categories,
      `      <description>${xml(article.excerpt)}</description>`,
      "    </item>",
    ].join("\n");
  });

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    "    <title>Sprig</title>",
    `    <link>${xml(site)}</link>`,
    `    <description>${xml(`Essays and quick notes by ${author.name}.`)}</description>`,
    "    <language>en</language>",
    ...(lastBuild ? [`    <lastBuildDate>${rfc822(lastBuild)}</lastBuildDate>`] : []),
    `    <atom:link href="${xml(`${site}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    ...itemXml,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
