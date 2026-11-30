"use server";
// Mark notifications read, as Server Actions. These are public POST endpoints: the caller is verified with getUser()
// (asks the Auth server, never trusts the cookie alone), the id is validated, and ONLY `read_at` is written (the only
// column `authenticated` may update on notifications). RLS (`user_id = auth.uid()`) is the real guard; the extra
// `.eq("user_id", ...)` below is belt and braces and keeps the unread partial index in play.
//
// Reads (the list, the bell's head count) run in the browser with the viewer's own session: see
// components/notifications/notifications-data.ts. Next dispatches Server Actions one at a time per client, so a read
// polled through an action would queue behind a click; mutations are the only thing that belongs here.
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { MarkReadResult } from "@/components/notifications/notification-types";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SIGN_IN = "Sign in to manage your notifications.";
const FAILED = "Couldn't update your notifications. Check your connection, then try again.";

async function signedIn() {
  if (!isSupabaseConfigured()) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    return { supabase, userId: data.user.id };
  } catch {
    return null;
  }
}

// Never log message text; the code is enough to debug a policy or connectivity problem.
function logFailure(action: string, error: { code?: string }) {
  console.error(`[notifications] ${action} failed: code=${error.code ?? "none"}`);
}

/** Marks one of the caller's notifications read. Idempotent: an already-read or foreign id is a quiet no-op. */
export async function markNotificationRead(id: string): Promise<MarkReadResult> {
  if (typeof id !== "string" || !UUID_RE.test(id)) return { ok: false, error: "That notification isn't valid." };

  const session = await signedIn();
  if (!session) return { ok: false, error: SIGN_IN };

  const { error } = await session.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", session.userId)
    .is("read_at", null);
  if (error) {
    logFailure("mark read", error);
    return { ok: false, error: FAILED };
  }
  return { ok: true };
}

/** Marks every unread notification of the caller read. */
export async function markAllNotificationsRead(): Promise<MarkReadResult> {
  const session = await signedIn();
  if (!session) return { ok: false, error: SIGN_IN };

  const { error } = await session.supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", session.userId)
    .is("read_at", null);
  if (error) {
    logFailure("mark all read", error);
    return { ok: false, error: FAILED };
  }
  return { ok: true };
}
