import type { Metadata } from "next";
import { pickTrending, TrendingList } from "@/components/article/trending-list";
import { WriteGate } from "@/components/editor/write-gate";
import { WriteProvider } from "@/components/editor/write-context";
import { WriteRail } from "@/components/editor/write-rail";
import { DashboardShell } from "@/components/shell/dashboard-shell";
import { getArticles } from "@/lib/blog/data";

export const metadata: Metadata = { title: "Write", robots: { index: false } };

// Author-only editor. The role is resolved on the client (`?as=author` preview), so the gate decides what renders.
// The author's rail is the publishing checklist; everyone else (locked state) sees Trending.
export default async function WritePage() {
  const articles = await getArticles();
  return (
    <WriteProvider>
      <DashboardShell rail={<WriteRail fallback={<TrendingList articles={pickTrending(articles)} className="mt-3" />} />}>
        <WriteGate />
      </DashboardShell>
    </WriteProvider>
  );
}
