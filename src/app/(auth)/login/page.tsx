import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/auth-form";
import { AuthHeading, AuthScreen } from "@/components/auth/auth-screen";
import { AUTH_LINK_ERROR, isGoogleAuthEnabled } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { safeNextPath } from "@/lib/supabase/redirect";
import { getViewer } from "@/lib/supabase/server-viewer";

export const metadata: Metadata = { title: "Sign in" };

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

// Reads ?next= and ?error= on the server (so the hidden `next` field and the error exist in the HTML, with or without JS).
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const params = await searchParams;
  const next = safeNextPath(first(params.next));

  // The signed-in author has nothing to do here. A signed-in reader still gets the form: it is how they switch to the
  // author account (e.g. from the locked /write card).
  if (isSupabaseConfigured() && (await getViewer()).role === "author") redirect(next);

  return (
    <AuthScreen>
      <AuthHeading title="Sign in" />
      <LoginForm
        next={next}
        googleEnabled={isGoogleAuthEnabled()}
        initialError={first(params.error) === "auth" ? AUTH_LINK_ERROR : undefined}
      />
    </AuthScreen>
  );
}
