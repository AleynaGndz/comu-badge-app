import assert from 'node:assert/strict';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { loadTs } from '../helpers/load-ts.mjs';

export function postgresAdapter(pool) {
  const rpcs = {
    consume_api_rate_limit: ['p_scope', 'p_subject_hash'],
    issue_reward_coupon: ['p_user_id', 'p_reward_id', 'p_code'],
    coupon_badge_balance: ['p_user_id'],
    record_attendance: ['p_user_id', 'p_event_id', 'p_qr_token'],
    claim_background_work: ['p_limit'],
    finish_background_work: ['p_id', 'p_token', 'p_status', 'p_delay_seconds', 'p_code'],
  };
  return {
    async rpc(name, params) {
      const keys = rpcs[name];
      assert.ok(keys, 'Unexpected RPC: ' + name);
      const args = keys.map((_, index) => '$' + (index + 1)).join(',');
      try {
        const sql = name === 'claim_background_work' ? `select * from ${name}(${args})` : `select ${name}(${args}) result`;
        const { rows } = await pool.query(sql, keys.map(key => params[key]));
        return { data: name === 'claim_background_work' ? rows : rows[0].result, error: null };
      } catch (error) { return { data: null, error }; }
    },
    from(table) {
      assert.ok(['users', 'badge_mint_jobs', 'sol_payouts', 'event_deposits'].includes(table));
      const filters = [];
      const q = {
        select() { return q; },
        eq(key, value) { assert.ok(['id', 'wallet_address'].includes(key)); filters.push([key, value]); return q; },
        async maybeSingle() {
          try {
            const where = filters.map(([key], index) => `${key}=$${index + 1}`).join(' and ');
            const { rows } = await pool.query(`select * from ${table} where ${where}`, filters.map(([, value]) => value));
            assert.ok(rows.length <= 1);
            return { data: rows[0] ?? null, error: null };
          } catch (error) { return { data: null, error }; }
        },
      };
      return q;
    },
  };
}

export async function httpHarness(pool) {
  const sessions = new Map(), sessionScope = new AsyncLocalStorage();
  const supabase = postgresAdapter(pool);
  const api = loadTs('lib/api.ts', {
    'server-only': {}, '@/lib/supabase': { supabase },
    '@/lib/auth': { getSession: async () => sessionScope.getStore() ?? null },
  });
  const rateLimit = loadTs('lib/rate-limit.ts', { 'server-only': {}, '@/lib/api': api, '@/lib/supabase': { supabase } });
  const attendance = loadTs('lib/attendance.ts', { 'server-only': {}, '@/lib/api': api, '@/lib/supabase': { supabase } });
  const codes = loadTs('lib/coupon-codes.ts', { 'server-only': {} });
  const common = { '@/lib/api': api, '@/lib/supabase': { supabase }, '@/lib/rate-limit': rateLimit };
  const coupons = loadTs('app/api/coupons/route.ts', { ...common, '@/lib/coupon-codes': codes });
  const qr = loadTs('app/api/attendance/route.ts', { ...common, '@/lib/attendance': attendance,
    // The real SQL transaction queues the refund. No network submission from this harness.
    '@/lib/deposits': { processOwnRefund: async () => ({ state: 'pending', test_only: true }) },
  });
  const server = createServer(async (incoming, outgoing) => {
    try {
      let raw = '';
      for await (const bytes of incoming) {
        raw += bytes;
        if (raw.length > 4096) throw new Error('Oversized test request');
      }
      const handler = { '/api/coupons': coupons.POST, '/api/attendance': qr.POST }[incoming.url];
      if (incoming.method !== 'POST' || !handler) { outgoing.writeHead(404); outgoing.end(); return; }
      const request = new Request('http://127.0.0.1' + incoming.url, { method: 'POST', body: raw,
        headers: { 'content-type': 'application/json' } });
      const response = await sessionScope.run(sessions.get(incoming.headers['x-test-session']), () => handler(request));
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(await response.text());
    } catch { outgoing.writeHead(500); outgoing.end('{"error":"Test harness failed"}'); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return {
    session(user) {
      const token = randomUUID();
      sessions.set(token, { userId: user.id, walletAddress: user.wallet });
      return token;
    },
    async post(route, token, payload) {
      const started = performance.now();
      const response = await fetch(`http://127.0.0.1:${server.address().port}${route}`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-test-session': token },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(20_000),
      });
      return { status: response.status, data: await response.json(), ms: performance.now() - started,
        retryAfter: response.headers.get('retry-after') };
    },
    async close() {
      const closed = new Promise(resolve => server.close(resolve));
      server.closeAllConnections();
      await closed;
    },
    api, supabase,
  };
}

export function mockChain(pool) {
  const ledger = [], queueWaitMs = [];
  async function mint(job) {
    ledger.push({ kind: 'mint', id: job.id });
    await pool.query("update badge_mint_jobs set state='submitted',signed_transaction=$2,tx_signature=$3,last_valid_block_height=100,rpc_url='mock://solana',tree_address='test-tree' where id=$1",
      [job.id, 'mock-signed-' + job.id, 'mock-mint-' + job.id]);
    await pool.query('select complete_badge_mint($1,$2,$3)', [job.id, 'mock-mint-' + job.id, 'mock-asset-' + job.id]);
  }
  async function payout(job) {
    ledger.push({ kind: 'refund', id: job.id });
    await pool.query("update sol_payouts set state='confirmed',signed_transaction=$2,tx_signature=$3,last_valid_block_height=100,confirmed_at=now() where id=$1",
      [job.id, 'mock-signed-' + job.id, 'mock-refund-' + job.id]);
  }
  function worker({ beforeProcess = async () => {} } = {}) {
    const observe = processor => async job => {
      const { rows } = await pool.query('select extract(epoch from (clock_timestamp()-created_at))*1000 ms from background_work where mint_job_id=$1 or payout_id=$1', [job.id]);
      if (rows[0]) queueWaitMs.push(Number(rows[0].ms));
      await beforeProcess(job);
      return processor(job);
    };
    return loadTs('lib/background-worker.ts', {
      'server-only': {}, '@/lib/supabase': { supabase: postgresAdapter(pool) },
      '@/lib/api': { ApiError: class extends Error {} },
      '@/lib/deposit-chain': { devnetConnection: async () => {} },
      '@/lib/claim': { processMint: observe(mint) },
      '@/lib/deposits': { processPayout: observe(payout), reconcileDeposit: async () => { throw new Error('Unexpected unsettled deposit'); } },
    });
  }
  return { ledger, queueWaitMs, mint, payout, worker };
}

export function timing(responses, elapsedMs) {
  const sorted = responses.map(response => response.ms).sort((a, b) => a - b);
  const percentile = ratio => Number(sorted[Math.max(0, Math.ceil(sorted.length * ratio) - 1)].toFixed(2));
  return { requests: responses.length, elapsed_ms: Number(elapsedMs.toFixed(2)),
    p50_ms: percentile(0.5), p95_ms: percentile(0.95), max_ms: percentile(1),
    requests_per_second: Number((responses.length * 1000 / elapsedMs).toFixed(2)),
    statuses: responses.reduce((counts, response) => ({ ...counts, [response.status]: (counts[response.status] ?? 0) + 1 }), {}) };
}
