// Server-side reads for /write: the author's own articles (drafts included) and one article for editing.
// They run as the signed-in user (session cookies), so RLS lets the author see drafts and nobody else see anything.
// Callers have already established that the viewer is the author; RLS makes that a defence in depth, not the only gate.
import "server-only";
import { isPostId } from "@/lib/blog/author-rules";
import { resolveMediaUrl } from "@/lib/blog/queries";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { EditorPost, PostListItem } from "@/components/editor/types";

const LIST_LIMIT = 100;

/** The author's articles, most recently edited first. A failed read gives an empty list (the editor still works). */
export async function listMyArticles(): Promise<PostListItem[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select("id,slug,title,status,updated_at")
    .eq("kind", "article")
    .order("updated_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) {
    console.error(`[write] listing articles failed: code=${error.code ?? "none"} message=${error.message}`);
    return [];
  }
  return (data ?? []).flatMap((row) =>
    row.slug && row.title ? [{ id: row.id, slug: row.slug, title: row.title, status: row.status, updatedAt: row.updated_at }] : [],
  );
}

/** One article for the editor, or null when the id is malformed or no such article is visible. Throws on a database error. */
export async function loadEditorPost(id: string): Promise<EditorPost | null> {
  if (!isPostId(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select("id,slug,title,excerpt,body,cover_path,status,updated_at,post_tags(topic_slug)")
    .eq("id", id)
    .eq("kind", "article")
    .maybeSingle();
  if (error) throw new Error(`Supabase query failed (editor post ${id}): ${error.message}`);
  if (!data?.slug || !data.title) return null;

  return {
    id: data.id,
    slug: data.slug,
    status: data.status,
    title: data.title,
    excerpt: data.excerpt ?? "",
    body: data.body,
    tags: [...new Set((data.post_tags ?? []).map((tag) => tag.topic_slug))].sort(),
    // getPublicUrl only builds a string (no request); the same mapping the public pages use ('demo/..' -> '/demo/..').
    cover: data.cover_path ? { path: data.cover_path, url: resolveMediaUrl(createPublicClient(), data.cover_path) } : null,
    updatedAt: data.updated_at,
  };
}
