// Who is looking at the app: the shape every consumer reads through `useViewer()` (see viewer-context.tsx).
// With Supabase configured the viewer is the real session + the `profiles` row. The `?as=` constants and
// `viewerFromParam` below are PREVIEW ONLY: they are used solely while Supabase is NOT configured, so dev previews and
// a not-yet-connected deploy keep working. Remove them once the project is live.

export type Role = "guest" | "reader" | "author";

export type Viewer = {
  role: Exclude<Role, "guest">;
  name: string;
  initial: string;
  handle: string;
  /** Public URL of the viewer's uploaded avatar. Absent: render the initial-letter avatar. */
  avatarUrl?: string;
};

export const roleOf = (v: Viewer | null): Role => v?.role ?? "guest";

/** First letter of a display name, upper-cased, for the initial-letter avatar. */
export const initialOf = (name: string): string => (Array.from(name.trim())[0] ?? "?").toUpperCase();

// --- PREVIEW ONLY (Supabase not configured) ----------------------------------------------------------------------
// Preview roles on any page with `?as=reader` or `?as=author` (`?as=member` = reader, kept for old links).
// Inlined (not imported from the blog data layer) so the data layer can change without touching this file.
export const READER_PREVIEW: Viewer = { role: "reader", name: "Avery", initial: "A", handle: "avery" };
export const AUTHOR_PREVIEW: Viewer = { role: "author", name: "Mara Ellis", initial: "M", handle: "mara" };

export function viewerFromParam(as: string | string[] | null | undefined): Viewer | null {
  if (as === "author") return AUTHOR_PREVIEW;
  if (as === "reader" || as === "member") return READER_PREVIEW;
  return null;
}
