"use client";

import { CircleAlert, EyeOff, LoaderCircle } from "lucide-react";
import { useActionState, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { signIn } from "@/app/(auth)/actions";
import { authErrorMessage, type AuthFormState } from "@/lib/auth";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const inputClass =
  "w-full min-w-0 rounded-2xl border border-input bg-transparent dark:bg-input/30 h-12 px-4 py-1 text-[15px] caret-primary outline-none transition-colors placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring/50 " +
  "max-md:h-11 max-md:rounded-none max-md:border-0 max-md:bg-transparent dark:max-md:bg-transparent max-md:py-0 max-md:pl-0 max-md:text-[17px] max-md:tracking-[-0.01em] max-md:text-foreground max-md:placeholder:text-muted-foreground/50 max-md:focus-visible:ring-0";
const invalidClass = "border-destructive focus-visible:border-destructive focus-visible:ring-destructive/40";

// On mobile the fields sit in one grouped card with hairline dividers (iOS settings style).
const fieldGroupClass =
  "space-y-4 max-md:space-y-0 max-md:overflow-hidden max-md:rounded-[12px] max-md:bg-card max-md:[&>*+*]:relative max-md:[&>*+*]:before:absolute max-md:[&>*+*]:before:top-0 max-md:[&>*+*]:before:right-0 max-md:[&>*+*]:before:left-4 max-md:[&>*+*]:before:h-px max-md:[&>*+*]:before:origin-top max-md:[&>*+*]:before:scale-y-50 max-md:[&>*+*]:before:bg-foreground/15";

const submitClass =
  "inline-flex h-12 w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border-0 bg-primary px-6 text-[15px] font-extrabold tracking-normal whitespace-nowrap text-primary-foreground normal-case shadow-[0_3px_0_var(--primary-shadow)] outline-none transition-all select-none hover:brightness-105 focus-visible:ring-3 focus-visible:ring-ring/40 active:translate-y-0.5 active:shadow-none disabled:pointer-events-none disabled:opacity-50 max-md:mt-6 max-md:h-[50px] max-md:text-[17px]";

// Readers sign in with Google only. The browser client starts the OAuth flow (PKCE: it stores the code verifier in a
// cookie, which /auth/callback then needs to exchange the code), so this button needs JS.
function GoogleButton({ next }: { next: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();

  // Coming back from Google with the back button restores this page from the bfcache with the button still "pending".
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => {
      if (e.persisted) setPending(false);
    };
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  async function start() {
    setPending(true);
    setError(undefined);
    try {
      const { error } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (!error) return; // the browser is already navigating to Google
      setError(authErrorMessage(error, "oauth"));
    } catch {
      setError(authErrorMessage({}, "oauth"));
    }
    setPending(false);
  }

  return (
    <div>
      <button
        type="button"
        onClick={start}
        disabled={pending}
        className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border-2 border-border bg-card px-6 text-[15px] font-extrabold text-foreground shadow-[0_3px_0_var(--border)] transition-all select-none hover:bg-muted active:translate-y-0.5 active:shadow-none disabled:pointer-events-none disabled:opacity-50 max-md:h-[50px] max-md:gap-2.5 max-md:text-[17px]"
      >
        {pending ? (
          <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none max-md:h-[18px] max-md:w-[18px]" aria-hidden />
        ) : (
          <svg className="h-4 w-4 max-md:h-[18px] max-md:w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
          </svg>
        )}
        {pending ? "Opening Google…" : "Continue with Google"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-center text-[13px] leading-snug font-medium text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function OrDivider() {
  return (
    <div role="separator" className="flex items-center gap-3">
      <span className="h-px flex-1 bg-border" />
      <span className="text-[12px] leading-4 text-muted-foreground">or</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5 max-md:space-y-0">
      <div className="flex items-center justify-between max-md:hidden">
        <label htmlFor={id} className="flex items-center gap-2 text-[13px] font-bold select-none">
          {label}
        </label>
      </div>
      <div className="max-md:flex max-md:min-h-11 max-md:items-center max-md:pl-4">
        <label htmlFor={id} className="hidden w-[96px] shrink-0 text-[17px] tracking-[-0.01em] text-foreground max-md:block">
          {label}
        </label>
        <div className="relative max-md:flex-1">{children}</div>
      </div>
      {error ? (
        <p id={`${id}-error`} className="px-1 text-[12.5px] leading-snug font-medium text-destructive max-md:px-4 max-md:pb-2.5">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function EyeIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <path d="M2 8C2 8 6.47715 3 12 3C17.5228 3 22 8 22 8" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
      <path
        d="M21.544 13.045C21.848 13.4713 22 13.6845 22 14C22 14.3155 21.848 14.5287 21.544 14.955C20.1779 16.8706 16.6892 21 12 21C7.31078 21 3.8221 16.8706 2.45604 14.955C2.15201 14.5287 2 14.3155 2 14C2 13.6845 2.15201 13.4713 2.45604 13.045C3.8221 11.1294 7.31078 7 12 7C16.6892 7 20.1779 11.1294 21.544 13.045Z"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path d="M15 14C15 12.3431 13.6569 11 12 11C10.3431 11 9 12.3431 9 14C9 15.6569 10.3431 17 12 17C13.6569 17 15 15.6569 15 14Z" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function PasswordField({ error, autoFocus }: { error?: string; autoFocus?: boolean }) {
  const [showPassword, setShowPassword] = useState(false);
  return (
    <Field id="password" label="Password" error={error}>
      <input
        id="password"
        name="password"
        required
        type={showPassword ? "text" : "password"}
        autoComplete="current-password"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="Password"
        autoFocus={autoFocus}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? "password-error" : undefined}
        className={cn(inputClass, error && invalidClass, "pr-10 max-md:pr-11")}
      />
      <button
        type="button"
        aria-label={showPassword ? "Hide password" : "Show password"}
        aria-pressed={showPassword}
        onClick={() => setShowPassword((v) => !v)}
        className="absolute top-1/2 right-3 -translate-y-1/2 cursor-pointer rounded-full text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50 max-md:right-2 max-md:p-1.5 max-md:active:opacity-50"
      >
        {showPassword ? (
          <EyeOff strokeWidth={1.5} className="h-3.5 w-3.5 max-md:h-[18px] max-md:w-[18px]" aria-hidden />
        ) : (
          <EyeIcon className="h-3.5 w-3.5 max-md:h-[18px] max-md:w-[18px]" />
        )}
      </button>
    </Field>
  );
}

// `autoFocus` is what moves focus to the alert when the page is re-rendered by a no-JS form post (a plain HTML
// `autofocus`); with JS, the effect in useFormFocus does it on every submit.
function FormAlert({ message, ref }: { message?: string; ref: Ref<HTMLDivElement> }) {
  if (!message) return null;
  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      autoFocus
      className="flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-[14px] leading-snug font-medium text-destructive outline-none focus-visible:ring-2 focus-visible:ring-destructive/40 max-md:mt-4"
    >
      <CircleAlert className="mt-px h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
      <p>{message}</p>
    </div>
  );
}

// After each submit move focus to the first invalid field, or to the alert when the problem is form-wide.
function useFormFocus(state: AuthFormState, initial: AuthFormState) {
  const formRef = useRef<HTMLFormElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state === initial) return;
    const invalid = formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    (invalid ?? alertRef.current)?.focus();
  }, [state, initial]);
  return { formRef, alertRef };
}

/** The /login form: Google first when it is on (readers), then the author's email + password. */
export function LoginForm({
  next,
  googleEnabled,
  initialError,
}: {
  /** Where to go after signing in. Already validated with safeNextPath by the page; the action validates it again. */
  next: string;
  /** Show "Continue with Google" (the page decides from NEXT_PUBLIC_GOOGLE_AUTH + Supabase being configured). */
  googleEnabled: boolean;
  /** Error to show on first render, e.g. from /login?error=auth. */
  initialError?: string;
}) {
  const initial = useMemo<AuthFormState>(() => (initialError ? { error: initialError } : {}), [initialError]);
  const [state, formAction, pending] = useActionState(signIn, initial);
  const { formRef, alertRef } = useFormFocus(state, initial);
  const emailError = state.fieldErrors?.email;
  const passwordError = state.fieldErrors?.password;

  return (
    <div className="space-y-5">
      {googleEnabled ? (
        <>
          <GoogleButton next={next} />
          <OrDivider />
        </>
      ) : null}
      <form ref={formRef} action={formAction} noValidate className="space-y-4 max-md:space-y-0">
        <input type="hidden" name="next" value={next} />
        <div className={fieldGroupClass}>
          <Field id="email" label="Email" error={emailError}>
            <input
              id="email"
              name="email"
              required
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="next"
              placeholder="name@example.com"
              defaultValue={state.values?.email}
              autoFocus={!!emailError}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? "email-error" : undefined}
              className={cn(inputClass, emailError && invalidClass, "max-md:pr-4")}
            />
          </Field>
          <PasswordField error={passwordError} autoFocus={!emailError && !!passwordError} />
        </div>
        <FormAlert ref={alertRef} message={state.error} />
        <button type="submit" disabled={pending} aria-disabled={pending} className={submitClass}>
          {pending ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden /> : null}
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
