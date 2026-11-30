// Who is making this request, as established on the server. Use this in Server Components, Server Actions
// and Route Handlers; never decide authorization from anything the browser sends.
import { cache } from "react";
import { isSupabaseConfigured } from "./env";
import { createClient } from "./server";

export type ViewerRole = "guest" | "reader" | "author";
export type ViewerUser = { id: string; email: string | null };
export type ViewerProfile = {
  handle: string;
  name: string;
  avatar_path: string | null;
  role: "reader" | "author";
};

export type ServerViewer =
  | { role: "guest"; user: null; profile: null }
  // `profile` is null only when a verified user has no profiles row yet (treated as a plain reader).
  | { role: "reader" | "author"; user: ViewerUser; profile: ViewerProfile | null };

const GUEST: ServerViewer = { role: "guest", user: null, profile: null };

// Rows come back untyped until generated database types exist, so narrow by hand instead of casting.
function toProfile(row: unknown): ViewerProfile | null {
  if (typeof row !== "object" || row === null) return null;
  const { handle, name, avatar_path, role } = row as Record<string, unknown>;
  if (typeof handle !== "string" || typeof name !== "string") return null;
  if (role !== "reader" && role !== "author") return null;
  return { handle, name, avatar_path: typeof avatar_path === "string" ? avatar_path : null, role };
}

// cache() dedupes repeat calls within one render pass (layout + page + components) to one lookup.
export const getViewer = cache(async (): Promise<ServerViewer> => {
  if (!isSupabaseConfigured()) return GUEST;

  const supabase = await createClient();
  // getClaims() verifies the JWT signature (local JWKS check, falling back to the Auth server).
  // getSession() only decodes the cookie and must not be trusted here.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return GUEST;

  const user: ViewerUser = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };

  // Role comes from profiles.role, which only SQL can set. Never read it from user_metadata (client-writable).
  const { data: row, error } = await supabase
    .from("profiles")
    .select("handle,name,avatar_path,role")
    .eq("id", user.id)
    .maybeSingle();

  // On a query error or missing row, fall back to the least privilege: reader.
  const profile = error ? null : toProfile(row);
  return { role: profile?.role ?? "reader", user, profile };
});
