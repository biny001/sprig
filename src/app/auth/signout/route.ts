// POST-only sign out (a GET link could be triggered by any page or image tag). Clears the session cookies.
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { privateRedirect } from "@/lib/supabase/redirect";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    // "local" ends only this device's session, so signing out on a laptop keeps the phone signed in.
    await supabase.auth.signOut({ scope: "local" });
  }

  // 303 turns the POST into a GET on the home page.
  return privateRedirect("/", 303);
}
