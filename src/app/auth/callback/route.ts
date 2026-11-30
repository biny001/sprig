// Lands here after Google sign-in, an email-confirmation link or a magic link. Turns the one-time
// code (or token hash) into a session cookie, then sends the person on to `next`.
import type { NextRequest } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { privateRedirect, safeNextPath } from "@/lib/supabase/redirect";
import { createClient } from "@/lib/supabase/server";

// Allow-list: Supabase's EmailOtpType accepts any string, so only forward known types to verifyOtp.
const OTP_TYPES = new Set<string>(["invite", "magiclink", "recovery", "email_change", "email"]);

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));

  if (!isSupabaseConfigured()) return privateRedirect("/");

  const supabase = await createClient();
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");

  if (code) {
    // OAuth and PKCE email links (needs the code-verifier cookie from the browser that started sign-in).
    // sb_flow_id only appears when several PKCE flows are in flight; auth-js reads it for us only in a browser.
    const flowId = searchParams.get("sb_flow_id");
    const { error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
    if (!error) return privateRedirect(next);
  } else if (tokenHash && type && OTP_TYPES.has(type)) {
    // Email links that carry a token hash also work when opened on another device.
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return privateRedirect(next);
  }

  // Missing/expired/denied. The login page decides how to word `error=auth`.
  return privateRedirect("/login?error=auth");
}
