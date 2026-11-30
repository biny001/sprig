import type { NextConfig } from "next";

type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

// Uploaded covers and avatars are served from the project's public Storage buckets. next/image only loads hosts listed
// in remotePatterns, so derive the pattern from NEXT_PUBLIC_SUPABASE_URL when it is set (read once, at config load).
// With no env var (mock-data mode) there is nothing to allow. Scoped to the two public buckets, not the whole host.
function supabaseStoragePatterns(): RemotePattern[] {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return [];
  try {
    const url = new URL(raw);
    const protocol = url.protocol === "http:" ? "http" : "https";
    return ["covers", "avatars"].map((bucket) => ({
      protocol,
      hostname: url.hostname,
      port: url.port,
      pathname: `/storage/v1/object/public/${bucket}/**`,
      search: "",
    }));
  } catch {
    return []; // an invalid URL is reported with a clear message by src/lib/supabase/env.ts at first use
  }
}

const nextConfig: NextConfig = {
  devIndicators: false,
  images: { remotePatterns: supabaseStoragePatterns() },
  // The blog has one author and readers sign in with Google, so there is no create-account page any more. Query values
  // (like ?next=) are passed through to /login, which validates them with safeNextPath.
  async redirects() {
    return [{ source: "/signup", destination: "/login", permanent: true }];
  },
};

export default nextConfig;
