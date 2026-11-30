// Cookie-free anon Supabase client for PUBLIC reads (published posts, topics, comments, counts, the author profile).
// It never touches cookies() or headers(), so pages that use it stay static / ISR instead of turning dynamic. It sends
// only the publishable key, so Postgres sees the `anon` role and RLS decides what comes back. Never use it for
// anything tied to a viewer (their likes, bookmarks, drafts): that belongs to ./server (session cookies).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./db-types";
import { getSupabaseEnv } from "./env";

export type PublicClient = SupabaseClient<Database>;

export function createPublicClient(): PublicClient {
  const { url, key } = getSupabaseEnv();
  return createClient<Database>(url, key, {
    // No user session lives here: nothing to persist, refresh or look for in the URL.
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
