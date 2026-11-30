// Server Supabase client for Server Components, Server Actions and Route Handlers.
// Always create a fresh client per request: it is bound to this request's cookies.
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./db-types";
import { getSupabaseEnv } from "./env";

export async function createClient() {
  const { url, key } = getSupabaseEnv();
  // `cookies()` is async in Next 16.
  const cookieStore = await cookies();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot write cookies. Safe to ignore: src/proxy.ts refreshes the session
          // (and writes the cookies) before any page renders.
        }
      },
    },
  });
}
