import { Archive } from "lucide-react";
import type { Metadata } from "next";
import { groupByMonth } from "@/components/feed/format";
import { SectionLabel } from "@/components/feed/post-card";
import { CompactPostList } from "@/components/lists/compact-post-row";
import { ContentPage } from "@/components/shell/content-page";
import { getPosts } from "@/lib/blog/data";

export const metadata: Metadata = {
  title: "Archive",
  description: "Every article and note on Sprig, grouped by month.",
};

export default async function ArchivePage() {
  const posts = await getPosts();
  const months = groupByMonth(posts);
  const articles = posts.filter((p) => p.kind === "article").length;
  const notes = posts.length - articles;

  return (
    <ContentPage
      title="Archive"
      description={`${articles} ${articles === 1 ? "article" : "articles"} · ${notes} ${notes === 1 ? "note" : "notes"}, newest first`}
      icon={<Archive className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />}
    >
      <div className="space-y-6 pt-2">
        {months.map((month) => (
          <section key={month.label}>
            <SectionLabel flat={false}>{month.label}</SectionLabel>
            <CompactPostList posts={month.posts} />
          </section>
        ))}
      </div>
    </ContentPage>
  );
}
