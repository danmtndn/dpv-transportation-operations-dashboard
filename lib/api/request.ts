import { appBaseUrl } from "@/lib/auth/base-url";
import { ApiError } from "./errors";

/** Largest JSON body the API accepts. A trip is well under 1 KB. */
export const MAX_JSON_BYTES = 16 * 1024;

/**
 * CSRF defence for cookie-authenticated writes, in addition to the session
 * cookie's SameSite=Lax. Browsers always send Origin on POST/PATCH and send
 * Sec-Fetch-Site on modern engines; a request with neither header comes from
 * a non-browser client, which cannot ride a victim's cookies.
 */
export function assertSameOrigin(request: Request): void {
  const expected = new URL(appBaseUrl() ?? request.url).origin;
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  const originOk = origin === null || origin === expected;
  const siteOk = fetchSite === null || fetchSite === "same-origin" || fetchSite === "none";
  if (!originOk || !siteOk) {
    throw new ApiError(403, "INVALID_ORIGIN", "Cross-site requests are not allowed.");
  }
}

/**
 * Reads a JSON body. Requires `Content-Type: application/json`, which also
 * forces a CORS preflight on any cross-origin attempt, and caps the size so
 * a huge body cannot exhaust server memory.
 */
export async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.split(";")[0].trim().toLowerCase() !== "application/json") {
    throw new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Content-Type must be application/json.");
  }
  const declared = Number(request.headers.get("content-length"));
  if (declared > MAX_JSON_BYTES) throw tooLarge();

  const text = await readTextWithLimit(request, MAX_JSON_BYTES);
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}

function tooLarge() {
  return new ApiError(413, "PAYLOAD_TOO_LARGE", `Request body must be at most ${MAX_JSON_BYTES / 1024} KB.`);
}

// Content-Length can be absent (chunked) or wrong, so count while reading.
async function readTextWithLimit(request: Request, limit: number): Promise<string> {
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw tooLarge();
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}
