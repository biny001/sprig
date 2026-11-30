"use client";
// Client-side viewer for the whole app. Same shape everywhere: `{ viewer, role, ready }`.
//
// Supabase configured  -> SessionViewerProvider: the real session (browser client) + the viewer's `profiles` row.
// Supabase NOT configured -> PreviewViewerProvider: the old `?as=reader|author` mock. PREVIEW ONLY, it exists so dev
//                            previews and a deploy without env vars keep working. Delete it once the project is live.
//
// Until the viewer resolves `ready` is false (server render + first client render) and role-dependent UI shows a neutral
// skeleton instead of painting the guest UI first. This is display state only: every write is authorized on the server
// (RLS + server actions re-check the session), so nothing here is a security boundary.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { initialOf, roleOf, viewerFromParam, type Role, type Viewer } from "./viewer";

type ViewerState = {
  viewer: Viewer | null;
  role: Role;
  /** False until the viewer is resolved on the client. Role-dependent UI renders a skeleton meanwhile. */
  ready: boolean;
};

type Slice = { viewer: Viewer | null; ready: boolean };

const ViewerContext = createContext<ViewerState>({ viewer: null, role: "guest", ready: false });

function Provide({ slice, children }: { slice: Slice; children: ReactNode }) {
  const value = useMemo(() => ({ viewer: slice.viewer, role: roleOf(slice.viewer), ready: slice.ready }), [slice]);
  return <ViewerContext.Provider value={value}>{children}</ViewerContext.Provider>;
}

export function ViewerProvider({ children }: { children: ReactNode }) {
  // NEXT_PUBLIC_* is inlined at build time, so server and client always pick the same branch (no hydration mismatch).
  return isSupabaseConfigured() ? (
    <SessionViewerProvider>{children}</SessionViewerProvider>
  ) : (
    <PreviewViewerProvider>{children}</PreviewViewerProvider>
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Real session
// ---------------------------------------------------------------------------------------------------------------

type BrowserClient = ReturnType<typeof createClient>;
type Resolved = { id: string; viewer: Viewer };
type ProfileRow = { handle: string; name: string; avatar_path: string | null; role: "reader" | "author" };

// Rows are untyped until generated database types exist, so narrow by hand. `role` only counts when it comes from
// the profiles row (set by SQL, never client-writable); user_metadata is client-writable and is never read for it.
function toProfile(row: unknown): ProfileRow | null {
  if (typeof row !== "object" || row === null) return null;
  const { handle, name, avatar_path, role } = row as Record<string, unknown>;
  if (typeof handle !== "string" || typeof name !== "string") return null;
  if (role !== "reader" && role !== "author") return null;
  return { handle, name, avatar_path: typeof avatar_path === "string" ? avatar_path : null, role };
}

function avatarUrlFor(supabase: BrowserClient, path: string | null): string | undefined {
  if (!path) return undefined;
  if (/^https?:\/\//i.test(path)) return path;
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl || undefined;
}

function sameViewer(a: Viewer | null, b: Viewer | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return a.role === b.role && a.name === b.name && a.handle === b.handle && a.avatarUrl === b.avatarUrl;
}

// The browser-readable session cookie (sb-<ref>-auth-token, chunked as .0/.1). The PKCE flow / code-verifier cookies
// that share the prefix are not a session.
const SESSION_COOKIE = /^sb-.+-auth-token(\.\d+)?$/;
function sessionCookieKey(): string {
  try {
    return document.cookie
      .split("; ")
      .filter((c) => SESSION_COOKIE.test(c.split("=")[0]))
      .join(";");
  } catch {
    return "";
  }
}

async function loadViewer(supabase: BrowserClient, last: Resolved | null): Promise<Resolved | null> {
  // getClaims() verifies the JWT (and refreshes it when it is close to expiry). No session: no claims, no network.
  const { data, error } = await supabase.auth.getClaims();
  if (error) return error.name === "AuthRetryableFetchError" ? last : null; // offline blip: keep who we were
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const id = claims.sub;

  const { data: row, error: profileError } = await supabase
    .from("profiles")
    .select("handle,name,avatar_path,role")
    .eq("id", id)
    .maybeSingle();
  // A failed profile read must not demote a known author to reader (or hide the account menu); keep the last good one.
  if (profileError && last?.id === id) return last;

  const profile = profileError ? null : toProfile(row);
  if (profile) {
    const { name, handle, role } = profile;
    return { id, viewer: { role, name, handle, initial: initialOf(name), avatarUrl: avatarUrlFor(supabase, profile.avatar_path) } };
  }

  // Signed in but no profile row (yet): least privilege, a plain reader. Names are display-only, so metadata is fine here.
  const meta = claims.user_metadata as Record<string, unknown> | undefined;
  const local = typeof claims.email === "string" ? claims.email.split("@")[0] : "";
  const metaName = typeof meta?.name === "string" ? meta.name.trim() : "";
  const name = metaName || local || "Reader";
  const handle = local.toLowerCase().replace(/[^a-z0-9_]+/g, "_").replace(/^_+|_+$/g, "") || "reader";
  return { id, viewer: { role: "reader", name, handle, initial: initialOf(name) } };
}

function SessionViewerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [slice, setSlice] = useState<Slice>({ viewer: null, ready: false });
  const refresh = useRef<() => void>(() => {});
  const cookieKey = useRef<string | null>(null);

  useEffect(() => {
    let supabase: BrowserClient;
    try {
      supabase = createClient();
    } catch {
      // Bad env (e.g. a secret key pasted into the public variable): behave as signed out instead of breaking every page.
      setSlice({ viewer: null, ready: true });
      return;
    }

    let cancelled = false;
    let latest = 0;
    let last: Resolved | null = null;

    const resolve = async () => {
      const mine = ++latest;
      cookieKey.current = sessionCookieKey();
      let next: Resolved | null;
      try {
        next = await loadViewer(supabase, last);
      } catch {
        next = last;
      }
      if (cancelled || mine !== latest) return; // a newer resolve superseded this one
      last = next;
      const viewer = next?.viewer ?? null;
      setSlice((s) => (s.ready && sameViewer(s.viewer, viewer) ? s : { viewer, ready: true }));
    };
    refresh.current = () => void resolve();
    void resolve();

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Same person, new token: nothing to reload. INITIAL_SESSION is covered by the resolve() above.
      if (event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") return;
      if (event === "SIGNED_IN" && session?.user.id === last?.id) return; // fires again on every tab refocus
      // auth-js holds its lock while this callback runs: calling it again from here would deadlock, so defer.
      setTimeout(() => void resolve(), 0);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    // A server action (sign in) writes the session cookies itself and then navigates; the browser client gets
    // no event for that, so compare the cookies after every navigation and re-resolve when they changed.
    const before = cookieKey.current;
    if (before === null) return;
    const now = sessionCookieKey();
    if (now === before) return;
    // Signed in or out (not just a token refresh): show the skeleton rather than the old identity while it loads.
    if ((before === "") !== (now === "")) setSlice((s) => (s.ready ? { ...s, ready: false } : s));
    refresh.current();
  }, [pathname]);

  return <Provide slice={slice}>{children}</Provide>;
}

// ---------------------------------------------------------------------------------------------------------------
// PREVIEW ONLY: runs solely while Supabase is not configured.
// Reads `?as=reader|author` (remembered in sessionStorage) after mount, so every route stays static.
// ---------------------------------------------------------------------------------------------------------------

function PreviewViewerProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [slice, setSlice] = useState<Slice>({ viewer: null, ready: false });
  useEffect(() => {
    // Remember the preview role across client navigations (links don't carry ?as=).
    const param = new URLSearchParams(window.location.search).get("as");
    if (param !== null) {
      try { sessionStorage.setItem("sprig:as", param); } catch {}
    }
    let as = param;
    if (as === null) {
      try { as = sessionStorage.getItem("sprig:as"); } catch {}
    }
    const viewer = viewerFromParam(as);
    // viewerFromParam returns shared constants, so an unchanged role keeps the same state (no re-render).
    setSlice((s) => (s.ready && s.viewer === viewer ? s : { viewer, ready: true }));
  }, [pathname]);
  return <Provide slice={slice}>{children}</Provide>;
}

/** Current viewer + role ("guest" | "reader" | "author") + `ready` (false until resolved; show a skeleton). */
export const useViewer = () => useContext(ViewerContext);
