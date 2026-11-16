// Who is looking at the app. Mock until better-auth's session replaces it in Phase 2.
// Preview roles on any page with `?as=reader` or `?as=author` (`?as=member` = reader, kept for old links).
import { author } from "@/lib/blog/data";

export type Role = "guest" | "reader" | "author";

export type Viewer = {
  role: Exclude<Role, "guest">;
  name: string;
  initial: string;
  handle: string;
};

export const READER_PREVIEW: Viewer = { role: "reader", name: "Avery", initial: "A", handle: "avery" };
export const AUTHOR_PREVIEW: Viewer = { role: "author", name: author.name, initial: author.initial, handle: author.handle };

export function viewerFromParam(as: string | string[] | null | undefined): Viewer | null {
  if (as === "author") return AUTHOR_PREVIEW;
  if (as === "reader" || as === "member") return READER_PREVIEW;
  return null;
}

export const roleOf = (v: Viewer | null): Role => v?.role ?? "guest";
