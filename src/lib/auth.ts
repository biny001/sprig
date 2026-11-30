// Contracts shared by the sign-in server action (app/(auth)/actions.ts), the /login form and the guest prompts.
// Pure module (no server or browser imports) so both sides can use it.
//
// Who can sign in: the ONE author (email + password, account created by the owner in the Supabase dashboard) and readers
// (Google only, behind NEXT_PUBLIC_GOOGLE_AUTH). There is no create-account flow.
//
// Message rules (frontend-design, "writing in design"): say what went wrong and how to fix it, plain verbs, sentence
// case, no apologies, never vague. Login messages never reveal whether an email has an account.
import { isSupabaseConfigured } from "@/lib/supabase/env";

type FieldName = "email" | "password";

export type AuthFormState = {
  /** Form-level problem (wrong password, rate limit...). Rendered as an alert above the submit button. */
  error?: string;
  /** Per-field problems, rendered under their field. */
  fieldErrors?: Partial<Record<FieldName, string>>;
  /** Echoed back so a failed submit keeps what was typed. The password is never echoed. */
  values?: { email?: string };
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const isValidEmail = (email: string) => email.length <= 254 && EMAIL_RE.test(email);

export const NOT_CONFIGURED_MESSAGE = "Accounts aren't turned on for this site yet. Check back soon.";

/** Shown on /login when /auth/callback redirects there with ?error=auth (a Google sign-in that did not complete). */
export const AUTH_LINK_ERROR =
  "Sign-in didn't complete. The link may have expired, or it was opened in a different browser. Try again.";

/** Google button: only when the owner has set up the OAuth client and flipped NEXT_PUBLIC_GOOGLE_AUTH=true. */
export function isGoogleAuthEnabled(): boolean {
  return isSupabaseConfigured() && process.env.NEXT_PUBLIC_GOOGLE_AUTH === "true";
}

/**
 * Can a reader sign in? Only through Google, so: Google is on. Without Supabase (the `?as=` preview) it stays true so
 * the preview keeps today's behaviour. When false, hide every "sign in to like / comment / save" nudge: it would promise
 * something a reader cannot do. The top-nav "Sign in" link stays either way (it is how the author gets in).
 */
export function readerSignInEnabled(): boolean {
  return !isSupabaseConfigured() || isGoogleAuthEnabled();
}

/** Link to /login that brings the person back to `pathname` afterwards (validated server-side by safeNextPath). */
export function loginHref(pathname: string): string {
  if (pathname === "/" || !pathname.startsWith("/") || pathname === "/login") return "/login";
  return `/login?next=${encodeURIComponent(pathname)}`;
}

// The structural bits of Supabase's AuthError we read, so this file needs no supabase import.
export type AuthErrorLike = { code?: string; status?: number; name?: string };

type AuthFlow = "login" | "oauth";

/** Plain-language message for a Supabase Auth error. Unknown errors get a safe, non-leaking fallback. */
export function authErrorMessage(error: AuthErrorLike, flow: AuthFlow): string {
  const { code, status, name } = error;

  if (code === "over_request_rate_limit" || status === 429) {
    return "Too many attempts. Wait a few minutes, then try again.";
  }
  if (name === "AuthRetryableFetchError" || status === 0 || (status !== undefined && status >= 500)) {
    return "Couldn't reach the sign-in service. Check your connection, then try again.";
  }

  switch (code) {
    case "invalid_credentials":
      // Same text for an unknown email and a wrong password, on purpose.
      return "Email or password is wrong. Check both and try again.";
    case "email_not_confirmed":
      return "This email isn't confirmed yet. Confirm it in the Supabase dashboard, then sign in.";
    case "email_provider_disabled":
      return "Email sign-in is turned off for this site.";
    case "user_banned":
      return "This account is disabled. Contact the site owner.";
    case "captcha_failed":
      return "Verification failed. Reload the page and try again.";
    case "provider_disabled":
    case "oauth_provider_not_supported":
      return "Google sign-in isn't turned on for this site.";
  }

  if (flow === "oauth") return "Couldn't start Google sign-in. Try again in a moment.";
  return "Couldn't sign in. Try again in a moment.";
}
