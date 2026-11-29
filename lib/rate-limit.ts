import "server-only";
import { createHash } from "node:crypto";
import { ApiError } from "@/lib/api";
import { supabase } from "@/lib/supabase";

type RateLimitScope = "login_verify" | "coupon_create" | "coupon_redeem" | "student_transaction";

// Authenticated routes pass the server-verified user ID. Login passes a validated
// wallet. Neither an IP header nor a client-supplied user ID can rotate a bucket.
export async function enforceRateLimit(scope: RateLimitScope, subject: string) {
  const subjectHash = createHash("sha256").update(`${scope}:${subject}`).digest("hex");
  let result;
  try {
    result = await supabase.rpc("consume_api_rate_limit", {
      p_scope: scope, p_subject_hash: subjectHash,
    });
  } catch {
    throw new ApiError("İstek sınırı kontrolü şu an kullanılamıyor. Lütfen tekrar deneyin.", 503, 5);
  }
  const { data, error } = result;
  if (error || !data || typeof data.allowed !== "boolean" ||
      !Number.isInteger(data.retry_after) || data.retry_after < 0 || data.retry_after > 60 ||
      (!data.allowed && data.retry_after < 1)) {
    throw new ApiError("İstek sınırı kontrolü şu an kullanılamıyor. Lütfen tekrar deneyin.", 503, 5);
  }
  if (!data.allowed) throw new ApiError("Çok fazla istek gönderdiniz. Lütfen biraz bekleyip tekrar deneyin.", 429, data.retry_after);
}
