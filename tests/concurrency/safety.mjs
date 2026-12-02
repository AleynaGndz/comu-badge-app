export function localPostgresUrl(value) {
  const url = new URL(value);
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
      !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
      url.pathname !== '/postgres' || url.search || url.hash) {
    throw new Error('Concurrency tests require an explicit loopback Postgres control database');
  }
  return url;
}

export function isolatedDatabaseUrl(value, runId) {
  if (!/^[a-f0-9]{16}$/.test(runId ?? '')) throw new Error('Invalid concurrency test run ID');
  const url = new URL(value);
  const name = `campus_concurrency_${runId}`;
  const control = new URL(url);
  control.pathname = '/postgres';
  localPostgresUrl(control);
  if (url.pathname !== '/' + name) throw new Error('Refusing a database not owned by this test run');
  return { url, name };
}
