import { createHash, timingSafeEqual } from "node:crypto";
import { apiError, ApiError, json } from "@/lib/api";
import { runBackgroundBatch } from "@/lib/background-worker";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorize(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) throw new ApiError("Background worker is not configured", 503);
  const supplied = request.headers.get("authorization") ?? "";
  if (supplied.length > 1024 || !timingSafeEqual(
    createHash("sha256").update(supplied).digest(),
    createHash("sha256").update(`Bearer ${secret}`).digest(),
  )) throw new ApiError("Unauthorized", 401);
  if (process.env.BACKGROUND_JOBS_ENABLED !== "true") throw new ApiError("Background worker is paused", 503);
}
async function handle(request: Request) {
  try {
    authorize(request);
    return json({ success: true, ...await runBackgroundBatch() });
  } catch (error) { return apiError(error); }
}
export const GET = handle;
export const POST = handle;
