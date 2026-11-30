// Supabase public env. Keep the `process.env.NEXT_PUBLIC_*` reads literal: Next inlines them into the
// browser bundle at build time and does not inline dynamic lookups like process.env[name].
// Until both values exist the app keeps running on mock data (see isSupabaseConfigured).

export type SupabaseEnv = { url: string; key: string };

function readEnv(): { url: string | undefined; key: string | undefined } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  // Supabase renamed the "anon" key to "publishable key" (sb_publishable_...). The legacy anon JWT still
  // works, so accept either; the publishable name wins when both are set. Blank values count as unset.
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    undefined;
  return { url: url || undefined, key };
}

/** True once both the project URL and a public key are set. Gate every Supabase call on this. */
export function isSupabaseConfigured(): boolean {
  const { url, key } = readEnv();
  // Exactly one value set is a typo (e.g. a misnamed Vercel variable). In production, fail loudly instead of
  // silently serving mock data and the preview roles.
  if (Boolean(url) !== Boolean(key) && process.env.NODE_ENV === "production") {
    throw new Error(
      `Supabase is half-configured: ${url ? "the public key is missing" : "NEXT_PUBLIC_SUPABASE_URL is missing"}. Set both or neither (see .env.example).`,
    );
  }
  return Boolean(url && key);
}

// NEXT_PUBLIC_ values ship to every browser, so refuse a secret key pasted into the wrong variable.
function isSecretKey(key: string): boolean {
  if (key.startsWith("sb_secret_")) return true;
  const payload = key.split(".")[1];
  if (!payload) return false;
  try {
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return (JSON.parse(json) as { role?: unknown }).role === "service_role";
  } catch {
    return false;
  }
}

/** Returns the validated public config, or throws an error that names the variable to fix. */
export function getSupabaseEnv(): SupabaseEnv {
  const { url, key } = readEnv();
  if (!url) {
    throw new Error("Missing environment variable NEXT_PUBLIC_SUPABASE_URL (see .env.example).");
  }
  if (!key) {
    throw new Error(
      "Missing environment variable NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or the legacy NEXT_PUBLIC_SUPABASE_ANON_KEY); see .env.example.",
    );
  }
  try {
    new URL(url);
  } catch {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a valid URL (expected https://<project-ref>.supabase.co).");
  }
  if (isSecretKey(key)) {
    throw new Error(
      "The Supabase key in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY / NEXT_PUBLIC_SUPABASE_ANON_KEY is a secret (service_role) key. Use the publishable key; secret keys must never reach the browser.",
    );
  }
  return { url, key };
}
