import { Bookmark } from "lucide-react";
import type { Metadata } from "next";
import { BookmarksList } from "@/components/lists/bookmarks-list";
import { ContentPage } from "@/components/shell/content-page";
import { getPosts } from "@/lib/blog/data";

export const metadata: Metadata = {
  title: "Bookmarks",
  description: "Posts you saved to read later.",
};

export default async function BookmarksPage() {
  const posts = await getPosts();
  return (
    <ContentPage title="Bookmarks" description="Posts you saved to read later" icon={<Bookmark className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />}>
      <BookmarksList posts={posts} />
    </ContentPage>
  );
}
