import nextEnv from '@next/env';
import { spawn, execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, openSync, closeSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const script = fileURLToPath(import.meta.url);
const root = resolve(dirname(script), '..');
const runtime = resolve(root, '.local-worker');
const lockPath = resolve(runtime, 'pid.json');
const statusPath = resolve(runtime, 'status.json');
const logPath = resolve(runtime, 'worker.log');

export function workerUrl(value = 'http://127.0.0.1:3000/api/internal/jobs') {
  const url = new URL(value);
  if (url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
      url.username || url.password || url.search || url.hash || url.pathname !== '/api/internal/jobs') {
    throw new Error('Only a localhost /api/internal/jobs endpoint is allowed');
  }
  return url.href;
}
export async function tick({ url, secret, fetchImpl = fetch }) {
  const response = await fetchImpl(workerUrl(url), {
    method: 'POST', redirect: 'manual',
    headers: { Authorization: `Bearer ${secret}` },
    signal: AbortSignal.timeout(65_000),
  });
  if (!response.ok) throw new Error(`http_${response.status}`);
  const data = await response.json();
  if (data.success !== true || !['processed', 'done', 'retrying', 'needs_review'].every(key => Number.isSafeInteger(data[key]) && data[key] >= 0)) {
    throw new Error('invalid_response');
  }
  return Object.fromEntries(['processed', 'done', 'retrying', 'needs_review'].map(key => [key, data[key]]));
}
function readJson(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; }
}
function isOurProcess(lock) {
  if (!Number.isSafeInteger(lock?.pid) || lock.pid < 2 || typeof lock.instance !== 'string' || !/^[0-9a-f-]{36}$/.test(lock.instance)) return false;
  try {
    const command = execFileSync('ps', ['-p', String(lock.pid), '-o', 'command='], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    return command.includes(script) && command.includes('--run') && command.includes(`--instance=${lock.instance}`);
  } catch { return false; }
}
function removeOwnedLock(instance) {
  if (readJson(lockPath)?.instance === instance) {
    try { unlinkSync(lockPath); } catch { /* Already removed. */ }
  }
}
function config() {
  nextEnv.loadEnvConfig(root, true, { info() {}, error() {} });
  if (!process.env.CRON_SECRET || process.env.CRON_SECRET.length < 32) throw new Error('Configure CRON_SECRET in .env.local first');
  const interval = Number(process.env.LOCAL_WORKER_INTERVAL_MS ?? 30000);
  if (!Number.isInteger(interval) || interval < 5000 || interval > 300000) throw new Error('LOCAL_WORKER_INTERVAL_MS must be between 5000 and 300000');
  return { url: workerUrl(process.env.LOCAL_WORKER_URL), secret: process.env.CRON_SECRET, interval };
}
async function run(instance, options) {
  const fd = openSync(lockPath, 'wx', 0o600);
  writeFileSync(fd, JSON.stringify({ pid: process.pid, instance })); closeSync(fd);
  const controller = new AbortController();
  const stop = () => controller.abort();
  process.once('SIGTERM', stop); process.once('SIGINT', stop);
  process.once('exit', () => removeOwnedLock(instance));
  try {
    while (!controller.signal.aborted) {
      const state = { pid: process.pid, time: new Date().toISOString() };
      try { Object.assign(state, { status: 'ok', ...await tick(options) }); }
      catch (error) {
        // Fetch errors can contain credential-bearing URLs. Log only known safe codes.
        const code = /^http_\d{3}$/.test(error?.message) || error?.message === 'invalid_response' ? error.message : 'request_failed';
        Object.assign(state, { status: 'error', code });
      }
      writeFileSync(statusPath, JSON.stringify(state), { mode: 0o600 });
      console.log(JSON.stringify(state));
      try { await delay(options.interval, undefined, { signal: controller.signal }); }
      catch { break; }
    }
  } finally {
    removeOwnedLock(instance);
    writeFileSync(statusPath, JSON.stringify({ status: 'stopped', time: new Date().toISOString() }), { mode: 0o600 });
  }
}
async function main() {
  mkdirSync(runtime, { recursive: true, mode: 0o700 });
  const command = process.argv[2] ?? 'start';
  const lock = readJson(lockPath);
  if (command === '--status') {
    console.log(JSON.stringify({ running: isOurProcess(lock), ...(readJson(statusPath) ?? {}) })); return;
  }
  if (command === '--stop') {
    if (!isOurProcess(lock)) { console.log('Local worker is not running'); return; }
    process.kill(lock.pid, 'SIGTERM');
    for (let n = 0; n < 70 && isOurProcess(lock); n++) await delay(1000);
    if (isOurProcess(lock)) throw new Error('Worker is still finishing its request; check status again');
    console.log('Local worker stopped'); return;
  }
  const options = config();
  if (command === '--once') { console.log(JSON.stringify(await tick(options))); return; }
  if (command === '--run') {
    const instance = process.argv[3]?.replace(/^--instance=/, '');
    if (!/^[0-9a-f-]{36}$/.test(instance ?? '')) throw new Error('Invalid worker instance');
    await run(instance, options); return;
  }
  if (command !== 'start') throw new Error('Use start, --once, --status or --stop');
  if (isOurProcess(lock)) { console.log('Local worker is already running'); return; }
  if (existsSync(lockPath)) {
    if (!lock) { console.log('Local worker is starting; check status shortly'); return; }
    unlinkSync(lockPath);
  }
  const instance = randomUUID();
  const fd = openSync(logPath, 'a', 0o600);
  const child = spawn(process.execPath, [script, '--run', `--instance=${instance}`], {
    cwd: root, detached: true, stdio: ['ignore', fd, fd], env: process.env,
  });
  closeSync(fd); child.unref();
  for (let n = 0; n < 50; n++) {
    const current = readJson(lockPath);
    if (isOurProcess(current)) { console.log(`Local worker running (PID ${current.pid}); interval ${options.interval / 1000}s`); return; }
    await delay(100);
  }
  throw new Error('Worker failed to start; inspect .local-worker/worker.log');
}
if (process.argv[1] && resolve(process.argv[1]) === script) {
  main().catch(error => {
    // Never print request stack traces or configuration values.
    const safe = /^(Only a localhost|Configure CRON_SECRET|LOCAL_WORKER_INTERVAL_MS|Use start|Local worker|Worker |Invalid worker)/.test(error?.message);
    console.error(safe ? error.message : 'Local worker request failed; verify server and worker configuration');
    process.exitCode = 1;
  });
}
