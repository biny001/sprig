// Shared server half of /write (new article) and /write/[id] (edit one). It decides WHO may see the editor before any
// editor code or draft is sent to the browser:
//   - Supabase configured: the viewer comes from the session (profiles.role). Only the author gets the editor and their
//     own articles; a guest or reader gets the locked card. (Every Server Action re-checks, and RLS is the real guard.)
//   - Supabase not configured: the local demo; the `?as=author` preview role is resolved on the client.
import { pickTrending, TrendingList } from "@/components/article/trending-list";
import { MissingPostCard, WriteGate } from "@/components/editor/write-gate";
import { WriteProvider } from "@/components/editor/write-context";
import { WriteRail } from "@/components/editor/write-rail";
import { DashboardShell } from "@/components/shell/dashboard-shell";
import { getArticles, getTopics } from "@/lib/blog/data";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getViewer } from "@/lib/supabase/server-viewer";
import { listMyArticles, loadEditorPost } from "./data";

async function Trending() {
  return <TrendingList articles={pickTrending(await getArticles())} className="mt-3" />;
}

export async function WriteScreen({ editId }: { editId?: string }) {
  // ---- local demo ----
  if (!isSupabaseConfigured()) {
    // There is no database to hold an article with an address.
    if (editId) {
      return (
        <DashboardShell rail={<Trending />}>
          <MissingPostCard />
        </DashboardShell>
      );
    }
    const topics = await getTopics();
    return (
      <WriteProvider mode="local" topics={topics} initial={null} posts={[]}>
        <DashboardShell rail={<WriteRail access="preview" fallback={<Trending />} />}>
          <WriteGate access="preview" />
        </DashboardShell>
      </WriteProvider>
    );
  }

  // ---- connected ----
  const viewer = await getViewer();
  if (viewer.role !== "author") {
    // The editor, topics and drafts are not even loaded: the page is the locked card and Trending.
    return (
      <WriteProvider mode="server" topics={[]} initial={null} posts={[]}>
        <DashboardShell rail={<WriteRail access={viewer.role} fallback={<Trending />} />}>
          <WriteGate access={viewer.role} />
        </DashboardShell>
      </WriteProvider>
    );
  }

  const [topics, posts, initial] = await Promise.all([getTopics(), listMyArticles(), editId ? loadEditorPost(editId) : null]);
  if (editId && !initial) {
    return (
      <DashboardShell rail={<Trending />}>
        <MissingPostCard />
      </DashboardShell>
    );
  }
  return (
    // key: moving between two articles must start a fresh editor state, never reuse the previous article's.
    <WriteProvider key={initial?.id ?? "new"} mode="server" topics={topics} initial={initial} posts={posts}>
      <DashboardShell rail={<WriteRail access="author" fallback={<Trending />} />}>
        <WriteGate access="author" />
      </DashboardShell>
    </WriteProvider>
  );
}
