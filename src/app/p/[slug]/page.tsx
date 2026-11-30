import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleActions } from "@/components/article/article-actions";
import { AuthorEditLink } from "@/components/article/author-edit-link";
import { ArticleCover, ArticleTitleBlock } from "@/components/article/article-header";
import { AuthorBox } from "@/components/article/author-box";
import { Comments } from "@/components/article/comments";
import { formatDate } from "@/components/article/format";
import { ArticleBody } from "@/components/article/markdown";
import { MoreFromAuthor, PrevNext } from "@/components/article/more-posts";
import { ReadingLayout } from "@/components/article/reading-layout";
import { ReadingProgress } from "@/components/article/reading-progress";
import { pickTrending, TrendingList } from "@/components/article/trending-list";
import { getArticle, getArticles, getAuthor, getComments } from "@/lib/blog/data";
import type { Article } from "@/lib/blog/types";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const articles = await getArticles();
  return articles.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [article, author] = await Promise.all([getArticle(slug), getAuthor()]);
  if (!article) return { title: "Not found" };
  return {
    title: article.title,
    description: article.excerpt,
    authors: [{ name: author.name }],
    openGraph: { type: "article", title: article.title, description: article.excerpt, publishedTime: article.publishedAt },
  };
}

/** Up to 3 other articles, closest topics first, then most read. */
function pickMore(all: Article[], current: Article, exclude: (Article | null)[]) {
  const skip = new Set([current.id, ...exclude.filter(Boolean).map((a) => a!.id)]);
  const shared = (a: Article) => a.tags.filter((t) => current.tags.includes(t)).length;
  return all
    .filter((a) => !skip.has(a.id))
    .sort((a, b) => shared(b) - shared(a) || b.views - a.views)
    .slice(0, 3);
}

/**
 * Article page: the cover runs across the screen, then a centred 42rem reading column (title block, body, actions,
 * "Written by", comments, more posts) with a slim Trending rail in the right gutter at xl.
 */
export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();

  const [all, comments] = await Promise.all([getArticles(), getComments(article.id)]);
  const i = all.findIndex((a) => a.id === article.id);
  const next = i > 0 ? all[i - 1] : null; // newer
  const prev = i >= 0 && i < all.length - 1 ? all[i + 1] : null; // older
  const more = pickMore(all, article, [prev, next]);
  const trending = pickTrending(all, { related: article });

  return (
    <>
      <ReadingProgress slug={article.slug} postId={article.id} targetId="article-body" />
      <ArticleCover src={article.cover} />
      <ReadingLayout rail={<TrendingList articles={trending} />} className="pt-8 pb-16 sm:pt-12 md:pb-24">
        <article className="relative">
          <AuthorEditLink postId={article.id} />
          <ArticleTitleBlock
            title={article.title}
            excerpt={article.excerpt}
            series={article.series}
            tags={article.tags}
            dateLabel={formatDate(article.publishedAt)}
            dateTime={article.publishedAt}
            readingMinutes={article.readingMinutes}
            views={article.views}
          />
          <div id="article-body" className="mt-10 pb-10">
            <ArticleBody source={article.body} size="page" />
          </div>
          <ArticleActions postId={article.id} slug={article.slug} likes={article.likes} comments={article.comments} title={article.title} />
        </article>

        <div className="mt-10 space-y-6">
          <AuthorBox />
          <Comments postId={article.id} initial={comments} total={Math.max(article.comments, comments.length)} />
          <MoreFromAuthor articles={more} />
          <PrevNext prev={prev} next={next} />
        </div>
      </ReadingLayout>
    </>
  );
}
