// Browser Supabase client for Client Components. @supabase/ssr keeps the session in cookies (not
// localStorage) so server renders see it, and returns one shared instance per page load.
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./db-types";
import { getSupabaseEnv } from "./env";

export function createClient() {
  const { url, key } = getSupabaseEnv();
  return createBrowserClient<Database>(url, key);
}
