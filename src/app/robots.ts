// /robots.txt: everything public is crawlable; the author editor and per-reader pages are not.
// Docs: 01-app/03-api-reference/03-file-conventions/01-metadata/robots.md.
import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const site = getSiteUrl();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/write", "/bookmarks", "/notifications", "/auth/"] },
    sitemap: `${site}/sitemap.xml`,
  };
}
