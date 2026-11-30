// Next 16 renamed middleware.ts to proxy.ts (Node.js runtime). Its only job here is keeping the Supabase
// session fresh. It is NOT an authorization layer: Server Actions run as POSTs to their page's route and
// can bypass a proxy matcher, so every action and route re-checks the viewer on the server.
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  // No project connected yet: stay out of the way so the app runs on mock data.
  if (!isSupabaseConfigured()) return NextResponse.next();
  return updateSession(request);
}

// Matcher values must be static literals. Skips build assets, the image optimizer, /demo (public images),
// metadata files and static file extensions.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|demo(?:/|$)|rss\\.xml|robots\\.txt|sitemap\\.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|txt|xml|woff|woff2)$).*)",
  ],
};
