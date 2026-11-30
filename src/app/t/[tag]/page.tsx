import { Hash } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FeedEndCard } from "@/components/feed/feed-end-card";
import { groupByMonth } from "@/components/feed/format";
import { PostList, SectionLabel } from "@/components/feed/post-card";
import { ContentPage } from "@/components/shell/content-page";
import { getPostsByTag, getTopic, getTopics } from "@/lib/blog/data";

type Props = { params: Promise<{ tag: string }> };

export async function generateStaticParams() {
  const topics = await getTopics();
  return topics.map((t) => ({ tag: t.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const topic = await getTopic((await params).tag);
  return topic ? { title: topic.label, description: topic.description } : { title: "Topic not found" };
}

export default async function TopicPage({ params }: Props) {
  const { tag } = await params;
  const topic = await getTopic(tag);
  if (!topic) notFound();
  const posts = await getPostsByTag(tag);
  const months = groupByMonth(posts);

  return (
    <ContentPage
      title={topic.label}
      description={topic.description}
      icon={<Hash className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />}
      actions={
        <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-muted px-2.5 text-[12px] font-semibold text-muted-foreground tabular-nums">
          {posts.length} {posts.length === 1 ? "post" : "posts"}
        </span>
      }
    >
      <div className="space-y-6 pt-2 max-sm:space-y-5">
        {months.map((month) => (
          <section key={month.label}>
            <SectionLabel>{month.label}</SectionLabel>
            <PostList posts={month.posts} />
          </section>
        ))}
        <FeedEndCard
          title={posts.length ? `That’s everything in ${topic.label}` : `Nothing in ${topic.label} yet`}
          body="Find more to read in the other topics."
          href="/topics"
          cta="All topics"
        />
      </div>
    </ContentPage>
  );
}
