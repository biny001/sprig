import type { Post } from "@/lib/blog/types";
import { cn } from "@/lib/utils";
import { ArticleCard } from "./article-card";
import { NoteCard } from "./note-card";

/** Renders the right card for a post. */
export function PostCard({ post }: { post: Post }) {
  return post.kind === "article" ? <ArticleCard article={post} /> : <NoteCard note={post} />;
}

/** Card list with the feed's spacing (flat full-bleed rows on mobile). */
export function PostList({ posts }: { posts: Post[] }) {
  return (
    <ul className="flex flex-col gap-6 max-sm:-mx-4 max-sm:gap-0 max-sm:divide-y max-sm:divide-border/60 max-sm:border-y max-sm:border-border/60">
      {posts.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
    </ul>
  );
}

/** Section label in the feed's small-caps style ("TODAY", "NOVEMBER 2026"). `flat` = cards render full-bleed on mobile. */
export function SectionLabel({ children, flat = true }: { children: React.ReactNode; flat?: boolean }) {
  return (
    <h2 className={cn("mb-2.5 px-1 text-[10.5px] font-bold tracking-[0.16em] text-muted-foreground uppercase", flat && "max-sm:mb-0 max-sm:pb-1")}>
      {children}
    </h2>
  );
}
