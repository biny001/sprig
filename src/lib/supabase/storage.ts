// Browser-side uploads to the public `covers` bucket (article covers AND note images).
//
// Why the browser uploads straight to Storage instead of going through a Server Action:
//   - Server Action bodies are capped at 1 MB (serverActions.bodySizeLimit); a 5 MB cover would need that cap raised for
//     EVERY action on the site, widening the request-size surface for one feature;
//   - the file would travel twice (browser -> Next server -> Supabase);
//   - the bucket already enforces everything that matters, with the author's own JWT: RLS lets only the author write
//     (storage.objects policies, migration 000400), the bucket caps size at 5 MB and allows only jpeg/png/webp/avif.
// The client-side check below is only to fail fast with a clear message; it is not the security boundary.
//
// What gets stored in posts.cover_path / posts.image_path is the object PATH ('<yyyy>/<uuid>.<ext>'), never the URL.
// Client components only (it uses the browser Supabase client).
import {
  COVER_BUCKET,
  COVER_MAX_BYTES,
  coverObjectPath,
  isUploadedMediaPath,
  validateImageFile,
} from "@/lib/blog/author-rules";
import { createClient } from "./client";

export type UploadResult = { ok: true; path: string } | { ok: false; error: string };

/** crypto.randomUUID() only exists in secure contexts (https / localhost); a plain-http LAN preview needs the fallback. */
function randomUuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function statusOf(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const { status, statusCode } = error as { status?: unknown; statusCode?: unknown };
  if (typeof status === "number") return status;
  const parsed = typeof statusCode === "string" ? Number.parseInt(statusCode, 10) : Number.NaN;
  return Number.isNaN(parsed) ? undefined : parsed;
}

/** Plain-language message for a Storage API error. */
function uploadErrorMessage(error: { message: string }): string {
  const message = error.message.toLowerCase();
  const status = statusOf(error);
  if (status === 413 || message.includes("maximum allowed size") || message.includes("payload too large")) {
    return `That image is over the ${COVER_MAX_BYTES / (1024 * 1024)} MB limit.`;
  }
  if (status === 415 || message.includes("mime type")) return "Use a JPEG, PNG, WebP or AVIF image.";
  if (status === 401 || status === 403 || message.includes("row-level security") || message.includes("jwt")) {
    return "Only the signed-in author can upload images. Sign in again and retry.";
  }
  return "The upload failed. Check your connection and try again.";
}

/** Validates (type + size) and uploads one image. Resolves with the object path to store, or a plain message. */
export async function uploadCover(file: File): Promise<UploadResult> {
  const checked = validateImageFile(file);
  if (!checked.ok) return { ok: false, error: checked.error };

  let supabase: ReturnType<typeof createClient>;
  try {
    supabase = createClient();
  } catch {
    return { ok: false, error: "Image uploads aren't available: Supabase isn't connected." };
  }

  const path = coverObjectPath(new Date().getUTCFullYear(), randomUuid(), checked.value.ext);
  try {
    const { error } = await supabase.storage.from(COVER_BUCKET).upload(path, file, {
      contentType: file.type,
      // The name is a fresh UUID, so the file never changes: let browsers and the CDN keep it for a year.
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) return { ok: false, error: uploadErrorMessage(error) };
  } catch {
    return { ok: false, error: "The upload failed. Check your connection and try again." };
  }
  return { ok: true, path };
}

/**
 * Best effort: deletes an object this browser uploaded but never saved onto a post (a replaced or removed pick).
 * Only paths in the upload format are touched; every failure is swallowed (an orphan file is harmless).
 */
export async function removeUploadedCover(path: string | null | undefined): Promise<void> {
  if (!path || !isUploadedMediaPath(path)) return;
  try {
    await createClient().storage.from(COVER_BUCKET).remove([path]);
  } catch {
    // ignore
  }
}
