// Canonical public origin of the site, for absolute URLs that leave the app: RSS items, the sitemap, robots.txt.
// Order: NEXT_PUBLIC_SITE_URL (set it in production, e.g. https://sprig.example.com), then Vercel's production domain
// (VERCEL_PROJECT_PRODUCTION_URL, host only), then localhost for `next dev`. Always returns an origin: no trailing slash.
const FALLBACK = "http://localhost:3000";

function toOrigin(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    return new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`).origin;
  } catch {
    return null;
  }
}

export function getSiteUrl(): string {
  return toOrigin(process.env.NEXT_PUBLIC_SITE_URL) ?? toOrigin(process.env.VERCEL_PROJECT_PRODUCTION_URL) ?? FALLBACK;
}
