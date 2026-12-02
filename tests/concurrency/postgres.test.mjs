import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import { Client, Pool } from 'pg';
import { isolatedDatabaseUrl } from './safety.mjs';
import { httpHarness, mockChain, timing } from './harness.mjs';

test('isolated Postgres: concurrent API requests and workers preserve financial invariants', { timeout: 180_000 }, async t => {
  const { url, name } = isolatedDatabaseUrl(process.env.CAMPUS_TEST_DATABASE_URL, process.env.CAMPUS_TEST_RUN_ID);
  const admin = new Client({ connectionString: url.toString(), ssl: false });
  await admin.connect();
  let pool, http;
  const report = { generated_at: new Date().toISOString(), run_id: process.env.CAMPUS_TEST_RUN_ID,
    node: process.version, sample_type: 'one burst per user count; timings are observations, not capacity limits',
    scope: 'Loopback HTTP, real API handlers/rate limits/migrations and multi-connection Postgres. Test sessions and fake Solana processors; excludes Next.js routing, Vercel capacity and real RPC latency.',
    max_database_connections: 50, checks: [], load: [] };
  try {
    assert.equal((await admin.query('select current_database() name')).rows[0].name, name);
    report.postgres = (await admin.query('show server_version')).rows[0].server_version;
    await admin.query(`do $$ begin
      if not exists(select from pg_roles where rolname='anon') then create role anon; end if;
      if not exists(select from pg_roles where rolname='authenticated') then create role authenticated; end if;
      if not exists(select from pg_roles where rolname='service_role') then create role service_role bypassrls; end if;
    end $$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);`);
    for (const file of (await fs.readdir('supabase/migrations')).filter(file => file.endsWith('.sql')).sort()) {
      await admin.query(await fs.readFile('supabase/migrations/' + file, 'utf8'));
    }
    pool = new Pool({ connectionString: url.toString(), ssl: false, max: 50,
      connectionTimeoutMillis: 5000, idleTimeoutMillis: 5000,
      options: '-c role=service_role -c statement_timeout=15000 -c lock_timeout=10000 -c application_name=campus-concurrency' });
    const warm = await Promise.all(Array.from({ length: 50 }, () => pool.connect()));
    assert.equal(new Set(warm.map(client => client.processID)).size, 50);
    for (const client of warm) client.release();
    http = await httpHarness(pool);
    const chain = mockChain(pool);
    const adminId = randomUUID(), sponsorId = randomUUID(), clubId = randomUUID();
    await admin.query("insert into users(id,wallet_address,role) values($1,'concurrency-admin','admin'),($2,'concurrency-sponsor','sponsor')", [adminId, sponsorId]);
    await admin.query("insert into clubs(id,name,admin_id) values($1,'Concurrency Test Club',$2)", [clubId, adminId]);
    const rewards = [randomUUID(), randomUUID()];
    for (const reward of rewards) await admin.query("insert into rewards(id,sponsor_id,title,required_badges) values($1,$2,'Concurrency Test Reward',1)", [reward, sponsorId]);
    async function event(paid = false) {
      const eventId = randomUUID();
      await admin.query("insert into events(id,club_id,title,event_date,qr_token,badge_key,deposit_lamports) values($1,$2,'Concurrency Test',now(),'test-qr','dev3pack',$3)", [eventId, clubId, paid ? 500000000 : 0]);
      return eventId;
    }
    async function student(eventId, { paid = false, credit = false } = {}) {
      const user = { id: randomUUID(), wallet: 'test-wallet-' + randomUUID() };
      await admin.query("insert into users(id,wallet_address,role) values($1,$2,'student')", [user.id, user.wallet]);
      user.token = http.session(user);
      if (paid) {
        const deposit = (await pool.query("select create_deposit_intent($1,$2,'mock-treasury','mock://solana') d", [user.id, eventId])).rows[0].d;
        await pool.query("insert into deposit_proposals(deposit_id,message,unsigned_transaction,last_valid_block_height) values($1,'mock-message','mock-unsigned',100)", [deposit.id]);
        await pool.query("select bind_deposit_payment($1,$2,$3,'mock-signed','mock-message')", [user.id, deposit.id, 'mock-deposit-' + deposit.id]);
        await pool.query('select confirm_deposit_payment($1,$2)', [deposit.id, 'mock-deposit-' + deposit.id]);
      }
      if (credit) {
        await pool.query("select record_attendance($1,$2,'test-qr')", [user.id, eventId]);
        const job = (await pool.query('select j.* from badge_mint_jobs j join attendance a on a.id=j.attendance_id where a.user_id=$1 and a.event_id=$2', [user.id, eventId])).rows[0];
        await chain.mint(job);
      }
      return user;
    }
    const purchase = (user, reward = rewards[0]) => http.post('/api/coupons', user.token, { reward_id: reward });
    const attend = (user, eventId) => http.post('/api/attendance', user.token, { event_id: eventId, qr_token: 'test-qr' });
    const balance = async user => (await pool.query('select coupon_badge_balance($1) b', [user.id])).rows[0].b;
    async function blocked(functionName, count) {
      const deadline = performance.now() + 5000;
      while (performance.now() < deadline) {
        // The coordinating transaction holds a row lock; refresh its statistics snapshot.
        await admin.query('select pg_stat_clear_snapshot()');
        const { rows } = await admin.query("select count(*)::int n from pg_stat_activity where datname=current_database() and application_name='campus-concurrency' and wait_event_type='Lock' and query like $1", ['%' + functionName + '%']);
        if (rows[0].n >= count) return;
        await new Promise(resolve => setTimeout(resolve, 20));
      }
      throw new Error('Requests did not overlap on the expected real database lock');
    }
    async function queued() {
      return (await pool.query("select count(*)::int n from background_work where status in ('queued','running')")).rows[0].n;
    }

    await t.test('last credit: two different campaigns race on separate connections, ten rounds', async () => {
      const eventId = await event();
      for (let round = 0; round < 10; round++) {
        const user = await student(eventId, { credit: true });
        await admin.query('begin');
        await admin.query('select id from users where id=$1 for update', [user.id]);
        const requests = Promise.all(rewards.map(reward => purchase(user, reward)));
        try { await blocked('issue_reward_coupon', 2); }
        finally { await admin.query('commit'); }
        const responses = await requests;
        assert.deepEqual(responses.map(r => r.status).sort(), [200, 403]);
        assert.deepEqual(await balance(user), { total: 1, spent: 1, available: 0 });
        assert.equal((await pool.query('select count(*)::int n from coupons where user_id=$1', [user.id])).rows[0].n, 1);
      }
      report.checks.push({ scenario: 'last-credit-different-rewards', rounds: 10, requests: 20, winners_per_round: 1, expected_rejections: 10 });
    });

    await t.test('same campaign retries are idempotent and the real rate limit rejects request eleven', async () => {
      const user = await student(await event(), { credit: true });
      const responses = await Promise.all(Array.from({ length: 10 }, () => purchase(user)));
      assert.ok(responses.every(r => r.status === 200));
      assert.equal(new Set(responses.map(r => r.data.coupon.id)).size, 1);
      assert.deepEqual(await balance(user), { total: 1, spent: 1, available: 0 });
      const limited = await purchase(user);
      assert.equal(limited.status, 429);
      assert.ok(Number(limited.retryAfter) > 0);
      report.checks.push({ scenario: 'coupon-idempotency-and-rate-limit', retries: 10, coupons: 1, eleventh_status: 429 });
    });

    await t.test('fifty simultaneous paid QR requests create one attendance, mint and full refund', async () => {
      const eventId = await event(true), user = await student(eventId, { paid: true });
      await admin.query('begin');
      await admin.query('select id from events where id=$1 for update', [eventId]);
      const requests = Promise.all(Array.from({ length: 50 }, () => attend(user, eventId)));
      try { await blocked('record_attendance', 50); }
      finally { await admin.query('commit'); }
      const responses = await requests;
      assert.equal(responses.filter(r => r.status === 201).length, 1);
      assert.equal(responses.filter(r => r.status === 409).length, 49);
      assert.equal((await pool.query('select count(*)::int n from attendance where event_id=$1', [eventId])).rows[0].n, 1);
      const jobs = (await pool.query('select j.* from badge_mint_jobs j join attendance a on a.id=j.attendance_id where a.event_id=$1', [eventId])).rows;
      const payouts = (await pool.query('select * from sol_payouts where event_id=$1', [eventId])).rows;
      assert.equal(jobs.length, 1); assert.equal(payouts.length, 1);
      assert.equal(Number(payouts[0].lamports), 500000000);
      await chain.mint(jobs[0]); await chain.payout(payouts[0]);
      assert.equal(await queued(), 0);
      report.checks.push({ scenario: 'duplicate-paid-qr', requests: 50, created: 1, expected_duplicates: 49, mint_jobs: 1, refunds: 1 });
    });

    await t.test('two real worker runners cannot process the same leased source', async () => {
      const eventId = await event(), user = await student(eventId);
      assert.equal((await attend(user, eventId)).status, 201);
      const before = chain.ledger.length;
      let entered, release;
      const started = new Promise(resolve => { entered = resolve; });
      const gate = new Promise(resolve => { release = resolve; });
      const firstWorker = chain.worker({ beforeProcess: async () => { entered(); await gate; } });
      const first = firstWorker.runBackgroundBatch({ maxItems: 1 });
      await Promise.race([started, first.then(() => { throw new Error('Worker ended before reaching the test gate'); })]);
      try { assert.equal((await chain.worker().runBackgroundBatch({ maxItems: 1 })).processed, 0); }
      finally { release(); }
      assert.equal((await first).done, 1);
      assert.equal(chain.ledger.length - before, 1);
      assert.equal(await queued(), 0);
      report.checks.push({ scenario: 'overlapping-workers', workers: 2, logical_mints: 1 });
    });

    await t.test('expired leases recover and the old lease cannot finish the new owner work', async () => {
      const eventId = await event(), user = await student(eventId);
      await attend(user, eventId);
      const first = (await pool.query('select * from claim_background_work(1)')).rows[0];
      await admin.query("update background_work set lease_until=now()-interval '1 second' where id=$1", [first.id]);
      const recovered = (await pool.query('select * from claim_background_work(1)')).rows[0];
      assert.equal(first.id, recovered.id); assert.notEqual(first.lease_token, recovered.lease_token);
      const stale = await pool.query("select finish_background_work($1,$2,'done',10,'confirmed') ok", [first.id, first.lease_token]);
      assert.equal(stale.rows[0].ok, false);
      const job = (await pool.query('select * from badge_mint_jobs where id=$1', [recovered.mint_job_id])).rows[0];
      await chain.mint(job);
      assert.equal(await queued(), 0);
      report.checks.push({ scenario: 'expired-lease', stale_completion_accepted: false, attempts: recovered.attempts });
    });

    for (const users of [5, 20, 50]) await t.test(`${users} users: paid attendance, two workers and coupon creation`, async () => {
      assert.equal(await queued(), 0);
      const eventId = await event(true), students = [];
      for (let index = 0; index < users; index++) students.push(await student(eventId, { paid: true }));
      const beforeLedger = chain.ledger.length, beforeWait = chain.queueWaitMs.length;
      let start = performance.now();
      const attendance = await Promise.all(students.map(user => attend(user, eventId)));
      const qrTiming = timing(attendance, performance.now() - start);
      assert.ok(attendance.every(r => r.status === 201));
      assert.equal(await queued(), users * 2);
      const workerStart = performance.now();
      const workers = [chain.worker(), chain.worker()];
      for (let round = 0; round < users + 2 && await queued(); round++) {
        await Promise.all(workers.map(worker => worker.runBackgroundBatch()));
      }
      const workerMs = performance.now() - workerStart;
      assert.equal(await queued(), 0);
      const ledger = chain.ledger.slice(beforeLedger);
      assert.equal(ledger.filter(entry => entry.kind === 'mint').length, users);
      assert.equal(ledger.filter(entry => entry.kind === 'refund').length, users);
      assert.equal(new Set(ledger.map(entry => entry.id)).size, users * 2);
      start = performance.now();
      const coupons = await Promise.all(students.map(user => purchase(user)));
      const couponTiming = timing(coupons, performance.now() - start);
      assert.ok(coupons.every(r => r.status === 200));
      for (const user of students) assert.deepEqual(await balance(user), { total: 1, spent: 1, available: 0 });
      const payouts = await pool.query('select count(*)::int n,sum(lamports)::bigint amount from sol_payouts where event_id=$1 and state=\'confirmed\'', [eventId]);
      assert.equal(payouts.rows[0].n, users);
      assert.equal(Number(payouts.rows[0].amount), users * 500000000);
      const waits = chain.queueWaitMs.slice(beforeWait).sort((a, b) => a - b);
      const measurement = { users, attendance: qrTiming, coupons: couponTiming,
        worker_ms: Number(workerMs.toFixed(2)), queue_wait_p95_ms: Number(waits[Math.ceil(waits.length * 0.95) - 1].toFixed(2)),
        logical_mints: users, full_refunds: users, duplicate_transfers: 0, unexpected_http_errors: 0 };
      report.load.push(measurement);
      t.diagnostic(JSON.stringify(measurement));
    });
    assert.equal(report.checks.length, 5); assert.equal(report.load.length, 3);
    report.passed = true;
    await fs.writeFile(process.env.CAMPUS_TEST_REPORT_PATH, JSON.stringify(report, null, 2) + '\n');
  } finally {
    await http?.close(); await pool?.end(); await admin.end();
  }
});
