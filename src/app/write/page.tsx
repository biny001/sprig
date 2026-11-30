import type { Metadata } from "next";
import { WriteScreen } from "./screen";

export const metadata: Metadata = { title: "Write", robots: { index: false } };

// Author-only editor for a new article. The role is decided on the server (see ./screen.tsx); a guest or reader gets the
// locked card. Reads the session cookie, so this page is always rendered per request, never statically cached.
export default function WritePage() {
  return <WriteScreen />;
}
