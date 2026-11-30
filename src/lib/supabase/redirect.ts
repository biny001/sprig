// Redirect helpers for the auth routes. Neither depends on the request's Host header, so they stay
// correct behind proxies and on LAN previews (where nextUrl.origin can resolve to "localhost").

// Validates a post-login `next` target so the auth routes can never act as an open redirect:
// only same-origin relative paths pass, everything else falls back.
const PLACEHOLDER_ORIGIN = "http://sprig.invalid";

export function safeNextPath(raw: string | null | undefined, fallback = "/"): string {
  // Must be a single-slash path. "//host" and "/\host" are protocol-relative URLs in browsers.
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) return fallback;
  // Reject control characters (CR/LF, tabs): browsers strip some of them, which can turn "/\t/host" into "//host".
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback;
  try {
    // Resolve against a throwaway origin: if the result leaves it, the input was not a plain relative path.
    const url = new URL(raw, PLACEHOLDER_ORIGIN);
    if (url.origin !== PLACEHOLDER_ORIGIN) return fallback;
    const safe = `${url.pathname}${url.search}${url.hash}`;
    // Dot-segment removal can turn "/.//host" into "//host" (protocol-relative), so check the NORMALISED result too.
    if (!/^\/(?![/\\])/.test(safe) || safe.includes("\\")) return fallback;
    return safe;
  } catch {
    return fallback;
  }
}

// Relative Location header (same thing next/navigation's redirect() sends). Next merges any cookies set via
// cookies() into the returned Response, so the session cookie rides on this redirect. no-store because that
// response can carry a Set-Cookie and must never be cached by a CDN.
export function privateRedirect(path: string, status: 303 | 307 = 307): Response {
  return new Response(null, { status, headers: { Location: path, "Cache-Control": "private, no-store" } });
}
