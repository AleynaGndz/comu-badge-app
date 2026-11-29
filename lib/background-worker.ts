import "server-only";
import { devnetConnection } from "@/lib/deposit-chain";
import { ApiError } from "@/lib/api";
import { supabase } from "@/lib/supabase";
import { processMint, type MintJob } from "@/lib/claim";
import { processPayout, reconcileDeposit, type Deposit, type SolPayout } from "@/lib/deposits";

export interface BackgroundWork {
  id: string; kind: "mint" | "deposit" | "payout";
  mint_job_id: string | null; deposit_id: string | null; payout_id: string | null;
  attempts: number; lease_token: string;
}
type Source = MintJob | Deposit | SolPayout;
type Outcome = { status: "queued" | "done" | "needs_review"; code: "pending" | "confirmed" | "manual_review" | "transient_error" };
const sourceTables = { mint: "badge_mint_jobs", deposit: "event_deposits", payout: "sol_payouts" } as const;
async function readSource(work: BackgroundWork): Promise<Source | null> {
  const id = work.kind === "mint" ? work.mint_job_id : work.kind === "deposit" ? work.deposit_id : work.payout_id;
  const { data, error } = await supabase.from(sourceTables[work.kind]).select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
function outcomeFor(source: Source): Outcome {
  if (source.state === "confirmed") return { status: "done", code: "confirmed" };
  if (source.state === "failed" || source.state === "review_required") return { status: "needs_review", code: "manual_review" };
  return { status: "queued", code: "pending" };
}
export function retryDelay(attempt: number, transient: boolean): number {
  // Bounded retries; confirmations poll quickly, outages back off to five minutes.
  return transient ? Math.min(300, 15 * 2 ** Math.min(5, Math.max(0, attempt - 1))) : 10;
}
async function processWork(work: BackgroundWork): Promise<Outcome> {
  try {
    const source = await readSource(work);
    // A concurrent source deletion cascades the queue row as well.
    if (!source) return { status: "needs_review", code: "manual_review" };
    const current = outcomeFor(source);
    if (current.status !== "queued") return current;
    if (work.kind === "mint") {
      await devnetConnection(); // Automatic minting is restricted to the project's Devnet environment.
      await processMint(source as MintJob); // Never auto-reset failed/ambiguous transactions.
    }
    else if (work.kind === "deposit") await reconcileDeposit(source as Deposit);
    else await processPayout(source as SolPayout);
    const latest = await readSource(work);
    return latest ? outcomeFor(latest) : { status: "needs_review", code: "manual_review" };
  } catch (error) {
    // Re-read after errors: the source may have safely advanced before the response was lost.
    try {
      const latest = await readSource(work);
      if (latest) {
        const result = outcomeFor(latest);
        if (result.status !== "queued") return result;
      }
    } catch { /* Keep the durable queue item retryable during database outages. */ }
    if (error instanceof ApiError && error.status === 409) return { status: "needs_review", code: "manual_review" };
    return { status: "queued", code: "transient_error" };
  }
}
export async function runBackgroundBatch({ maxItems = 10, budgetMs = 40_000 } = {}) {
  if (!Number.isInteger(maxItems) || maxItems < 1 || maxItems > 10 || !Number.isFinite(budgetMs) || budgetMs < 1 || budgetMs > 40_000) throw new Error("Invalid worker bounds");
  const started = Date.now();
  const summary = { processed: 0, done: 0, retrying: 0, needs_review: 0 };
  for (let i = 0; i < maxItems && Date.now() - started < budgetMs; i++) {
    // Claim just one item at a time so a Vercel deadline cannot strand an unstarted batch.
    const { data, error } = await supabase.rpc("claim_background_work", { p_limit: 1 });
    if (error) throw error;
    const work = (data as BackgroundWork[] | null)?.[0];
    if (!work) break;
    const result = await processWork(work);
    const { error: finishError } = await supabase.rpc("finish_background_work", {
      p_id: work.id, p_token: work.lease_token, p_status: result.status,
      p_delay_seconds: retryDelay(work.attempts, result.code === "transient_error"), p_code: result.code,
    });
    if (finishError) throw finishError; // Lease expiry recovers a lost finish response.
    summary.processed++;
    if (result.status === "done") summary.done++;
    else if (result.status === "needs_review") summary.needs_review++;
    else summary.retrying++;
  }
  return summary;
}
