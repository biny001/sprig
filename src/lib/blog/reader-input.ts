// Contracts + input checks for the reader actions (./actions-reader.ts) and the components that call them.
// Pure module: no server or browser imports, so the server action, the client UI and plain node scripts can share it.
//
// Message rules (same as lib/auth.ts): say what went wrong and how to fix it, plain verbs, no apologies.

/** Longest comment, in UTF-16 code units (what `String.length` and the textarea count). The database allows 2000. */
export const COMMENT_MAX = 1000;
/** RFC 5321 path limit, same as the `subscribers` check constraint. */
export const EMAIL_MAX = 254;

export type ActionErrorCode =
  /** Supabase env vars are not set: the site is running in preview mode. */
  | "unconfigured"
  /** No signed-in (non-anonymous) session. */
  | "guest"
  /** The input failed validation. Nothing was sent to the database. */
  | "invalid"
  /** The database refused (RLS): not your row, or the post is not published. */
  | "not_allowed"
  | "rate_limited"
  | "failed";

export type ActionFailure = { ok: false; code: ActionErrorCode; message: string };
export type ActionOk<T extends object = object> = { ok: true } & T;
export type ActionResult<T extends object = object> = ActionOk<T> | ActionFailure;

/** Result of a like / bookmark toggle: the state the server ended in, plus the fresh count for likes. */
export type ToggleResult = ActionResult<{ on: boolean; count: number | null }>;

export type CheckResult<T> = { ok: true; value: T } | { ok: false; message: string };

// NUL cannot be stored in a Postgres text column, and a lone surrogate is not valid UTF-8 once it reaches the database.
const UNSTORABLE = /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

/** Trims and checks a comment. The text is stored and rendered as text, so nothing else is changed or stripped. */
export function checkComment(raw: unknown): CheckResult<string> {
  if (typeof raw !== "string") return { ok: false, message: "Write a comment first." };
  const text = raw.trim();
  if (!text) return { ok: false, message: "Write a comment first." };
  if (text.length > COMMENT_MAX) return { ok: false, message: `Use ${COMMENT_MAX} characters or fewer.` };
  if (UNSTORABLE.test(text)) return { ok: false, message: "Remove the unsupported characters, then post again." };
  return { ok: true, value: text };
}

// Same shape as the check constraint on public.subscribers, so a value that passes here never fails in the database.
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

/** Trims and checks an email address. Lower-casing is left to the database (it does it in the RPC and a trigger). */
export function checkEmail(raw: unknown): CheckResult<string> {
  if (typeof raw !== "string") return { ok: false, message: "Enter a valid email address." };
  const email = raw.trim();
  if (!email || email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
    return { ok: false, message: "Enter a valid email address, like name@example.com." };
  }
  return { ok: true, value: email };
}

/** Reading progress as a whole number 0..100, or null when the value is not a finite number. Out-of-range values clamp. */
export function checkProgress(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.min(100, Math.max(0, Math.round(raw)));
}
