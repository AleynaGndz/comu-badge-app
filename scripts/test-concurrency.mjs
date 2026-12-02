import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { Client } from 'pg';
import { localPostgresUrl } from '../tests/concurrency/safety.mjs';

// Never loads .env.local, Supabase credentials or a Solana connection.
const runId = randomBytes(8).toString('hex');
const name = `campus_concurrency_${runId}`;
const container = `campus-concurrency-${runId}`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', timeout: 60_000 }).trim();
let ownedContainer = false, ownedDatabase = false, control, child, interrupted = false;
process.once('SIGINT', () => { interrupted = true; child?.kill('SIGTERM'); });
try {
  let base = process.env.CAMPUS_TEST_POSTGRES_URL;
  if (!base) {
    const password = randomBytes(20).toString('hex');
    docker('run', '--detach', '--rm', '--name', container,
      '--publish', '127.0.0.1::5432', '--env', `POSTGRES_PASSWORD=${password}`, 'postgres:17-alpine');
    ownedContainer = true;
    const port = docker('port', container, '5432/tcp').match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    if (!port) throw new Error('Could not determine isolated Postgres port');
    base = `postgresql://postgres:${password}@127.0.0.1:${port}/postgres`;
  }
  const url = localPostgresUrl(base);
  for (let attempt = 0; attempt < 60 && !interrupted; attempt++) {
    const candidate = new Client({ connectionString: url.toString(), connectionTimeoutMillis: 1000, ssl: false });
    try { await candidate.connect(); control = candidate; break; }
    catch { await candidate.end().catch(() => {}); await new Promise(resolve => setTimeout(resolve, 500)); }
  }
  if (!control || interrupted) throw new Error('Isolated Postgres did not become ready');
  await control.query(`create database "${name}"`);
  ownedDatabase = true;
  url.pathname = '/' + name;
  await mkdir('.local-worker', { recursive: true });
  child = spawn(process.execPath, ['--test', 'tests/concurrency/postgres.test.mjs'], {
    stdio: 'inherit', timeout: 240_000,
    env: { ...process.env, CAMPUS_TEST_DATABASE_URL: url.toString(), CAMPUS_TEST_RUN_ID: runId,
      CAMPUS_TEST_REPORT_PATH: path.resolve('.local-worker/concurrency-report.json') },
  });
  process.exitCode = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve(signal ? 1 : code ?? 1));
  });
} catch (error) {
  // Connection errors can embed credentials; only print controlled context.
  console.error('Concurrency test setup/run failed:', error.name);
  process.exitCode = 1;
} finally {
  if (ownedDatabase && control) {
    try {
      await control.query('select pg_terminate_backend(pid) from pg_stat_activity where datname=$1', [name]);
      await control.query(`drop database "${name}"`);
    } catch { console.error('Could not remove the isolated test database'); process.exitCode = 1; }
  }
  await control?.end().catch(() => {});
  if (ownedContainer) {
    try { docker('stop', '--time', '5', container); }
    catch { console.error('Could not stop the isolated test container'); process.exitCode = 1; }
  }
  if (interrupted) process.exitCode = 130;
}
