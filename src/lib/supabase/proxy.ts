// Session refresh for src/proxy.ts. Runs before rendering so Server Components always read a fresh token
// (they cannot write cookies themselves). Imported by the proxy only; pages use ./server instead.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./db-types";
import { getSupabaseEnv } from "./env";

// @supabase/ssr stores the session in cookies named sb-<project-ref>-auth-token (chunked as .0, .1, ...).
function hasSupabaseCookie(request: NextRequest): boolean {
  return request.cookies.getAll().some(({ name }) => name.startsWith("sb-"));
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  // Guests carry no session: skip the auth round trip and keep their responses cookie-free and cacheable.
  if (!hasSupabaseCookie(request)) return NextResponse.next({ request });

  const { url, key } = getSupabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // Write to the request too, so the rest of this request already sees the refreshed session.
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        // Cache-Control: no-store etc. Stops a CDN from serving one user's Set-Cookie to someone else.
        for (const [header, value] of Object.entries(headers)) response.headers.set(header, value);
      },
    },
  });

  // Do not put code between createServerClient and getClaims: this call verifies the JWT and, when it is
  // close to expiry, refreshes it (which triggers setAll above). Never trust getSession() on the server.
  await supabase.auth.getClaims();

  return response;
}
