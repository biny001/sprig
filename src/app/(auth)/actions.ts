"use server";
// Email + password sign in (the author) as a Server Action, used with useActionState so the form also works without JS.
// Server Actions are public POST endpoints: every input is validated here, and the session only ever comes from
// Supabase's own cookies (written by the server client). `next` is re-validated with safeNextPath, never trusted.
// This is the only account action on purpose: the author's account is created by the owner in the Supabase dashboard,
// and readers sign in with Google (browser-side, see components/auth/auth-form.tsx).
import { redirect } from "next/navigation";
import {
  authErrorMessage,
  isValidEmail,
  NOT_CONFIGURED_MESSAGE,
  type AuthErrorLike,
  type AuthFormState,
} from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { safeNextPath } from "@/lib/supabase/redirect";
import { createClient } from "@/lib/supabase/server";

const text = (value: FormDataEntryValue | null): string => (typeof value === "string" ? value : "");

function toErrorLike(error: unknown): AuthErrorLike {
  if (typeof error === "object" && error !== null) {
    const { code, status, name } = error as Record<string, unknown>;
    return {
      code: typeof code === "string" ? code : undefined,
      status: typeof status === "number" ? status : undefined,
      name: typeof name === "string" ? name : undefined,
    };
  }
  return {};
}

// Never log the email, password or message text; the code and status are enough to debug a mapping gap.
function logAuthFailure(error: AuthErrorLike) {
  console.error(`[auth] sign in failed: code=${error.code ?? "none"} status=${error.status ?? "none"} name=${error.name ?? "none"}`);
}

export async function signIn(_previous: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = text(formData.get("email")).trim();
  const password = text(formData.get("password"));
  const next = safeNextPath(text(formData.get("next")));
  const values = { email };

  const fieldErrors: NonNullable<AuthFormState["fieldErrors"]> = {};
  if (!email) fieldErrors.email = "Enter your email address.";
  else if (!isValidEmail(email)) fieldErrors.email = "Enter a valid email address, like name@example.com.";
  if (!password) fieldErrors.password = "Enter your password.";
  if (fieldErrors.email || fieldErrors.password) return { fieldErrors, values };

  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED_MESSAGE, values };

  let failure: AuthErrorLike | null = null;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) failure = toErrorLike(error);
  } catch (error) {
    failure = { ...toErrorLike(error), name: "AuthRetryableFetchError" };
  }
  if (failure) {
    logAuthFailure(failure);
    return { error: authErrorMessage(failure, "login"), values };
  }

  // The session cookies were written by the server client above; redirect() must stay outside the try block.
  redirect(next);
}
