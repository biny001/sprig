import type { Metadata } from "next";
import { WriteScreen } from "../screen";

export const metadata: Metadata = { title: "Edit article", robots: { index: false } };

// Author-only editor for an existing article (a draft or a published one). `id` is the post's uuid.
export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WriteScreen editId={id} />;
}
