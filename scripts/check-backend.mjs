import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd());

let missing = false;
for (const key of ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'JWT_SECRET',
  'SOLANA_RPC_URL', 'MINT_SECRET_KEY', 'MERKLE_TREE_ADDRESS', 'DEPOSIT_SECRET_KEY']) {
  const present = Boolean(process.env[key]);
  console.log(`${key}: ${present ? 'configured' : 'MISSING'}`);
  if (!present) missing = true;
}
if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
  try {
    const response = await fetch(new URL('/rest/v1/', process.env.SUPABASE_URL), {
      headers: { apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('schema request failed');
    const schema = await response.json();
    const columns = { api_rate_limits: ['scope', 'subject_hash', 'window_started_at', 'hits'], event_deposits: ['payment_signature'], deposit_proposals: ['message'], sol_payouts: ['kind', 'lamports'], club_admins: ['club_id', 'user_id'], events: ['badge_key', 'deposit_lamports'], auth_nonces: ['requester_hash'],
      badge_mint_jobs: ['signed_transaction', 'failed_attempts'], background_work: ['kind', 'status', 'lease_token', 'next_run_at'],
      rewards: ['active', 'expires_at'], coupons: ['used_by', 'badge_cost'] };
    for (const [table, names] of Object.entries(columns)) {
      for (const name of names) {
        const found = Boolean(schema.definitions?.[table]?.properties?.[name]);
        console.log(`database ${table}.${name}: ${found ? 'OK' : 'MIGRATION REQUIRED'}`);
        if (!found) missing = true;
      }
    }
    for (const name of ['record_attendance', 'issue_login_nonce', 'complete_badge_mint',
      'create_deposit_intent', 'bind_deposit_payment', 'confirm_deposit_payment', 'queue_deposit_refund', 'distribute_no_show_deposits', 'assign_event_badge', 'can_manage_club', 'managed_clubs', 'set_club_admin', 'create_club_event', 'delete_club_event', 'reset_failed_badge_mint', 'issue_reward_coupon', 'coupon_badge_balance', 'redeem_reward_coupon', 'claim_background_work', 'finish_background_work', 'consume_api_rate_limit', 'delete_catalog_badge']) {
      const found = Boolean(schema.paths?.[`/rpc/${name}`]);
      console.log(`database RPC ${name}: ${found ? 'OK' : 'MIGRATION REQUIRED'}`);
      if (!found) missing = true;
    }
  } catch {
    // Do not print fetch errors that might contain credential-bearing URLs.
    console.error('Could not inspect database schema; verify URL, service key and connectivity.');
    missing = true;
  }
}
if (missing) process.exitCode = 1;
