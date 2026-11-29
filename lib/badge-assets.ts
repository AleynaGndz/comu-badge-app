import "server-only";
import { ApiError } from "@/lib/api";

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_BADGE_BODY_BYTES = 3 * 1024 * 1024;

export function assetUri(value: unknown, field: string, maxBytes = 2048): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value !== value.trim() || Buffer.byteLength(value) > maxBytes) {
    throw new ApiError(`Invalid ${field}`, 400);
  }
  if (/^ipfs:\/\/[a-zA-Z0-9]+(?:\/[^\s?#]*)?$/.test(value)) return value;
  try {
    const url = new URL(value);
    if (url.protocol === "https:" && !url.username && !url.password) return value;
  } catch { /* Invalid URL. */ }
  throw new ApiError(`${field} must be an HTTPS URL or IPFS URI`, 400);
}

export function imageInput(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("data:")) {
    return { url: assetUri(value, "image_url"), bytes: null, contentType: null, extension: null };
  }
  const match = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw new ApiError("Use a PNG, JPEG, WebP or GIF base64 image", 400);
  const bytes = Buffer.from(match[2], "base64");
  if (bytes.toString("base64") !== match[2]) throw new ApiError("Invalid base64 image", 400);
  if (bytes.length > MAX_IMAGE_BYTES) throw new ApiError("Image exceeds 2 MiB", 413);
  const kind = match[1];
  const valid = kind === "png" ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
    : kind === "jpeg" ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
    : kind === "gif" ? ["GIF87a", "GIF89a"].includes(bytes.subarray(0, 6).toString())
    : bytes.subarray(0, 4).toString() === "RIFF" && bytes.subarray(8, 12).toString() === "WEBP";
  if (!valid) throw new ApiError("Image contents do not match its type", 400);
  return { url: null, bytes, contentType: `image/${kind}`, extension: kind === "jpeg" ? "jpg" : kind };
}

export async function badgeBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.body) throw new ApiError("Invalid request", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_BADGE_BODY_BYTES) {
        await reader.cancel();
        throw new ApiError("Badge request is too large", 413);
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch { /* Invalid JSON. */ }
  throw new ApiError("Invalid request", 400);
}
