import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localPostgresUrl, isolatedDatabaseUrl } from './concurrency/safety.mjs';

test('concurrency tests cannot target hosted or unrelated local databases', () => {
  const run = '0123456789abcdef';
  for (const value of ['postgres://user:pass@db.example.com/postgres',
    'postgres://user:pass@127.0.0.1/production', 'https://127.0.0.1/postgres',
    'postgres://user:pass@127.0.0.1/postgres?host=db.example.com']) {
    assert.throws(() => localPostgresUrl(value));
  }
  assert.throws(() => isolatedDatabaseUrl('postgres://user:pass@localhost/production', run));
  assert.throws(() => isolatedDatabaseUrl('postgres://user:pass@localhost/campus_concurrency_other', run));
  assert.throws(() => isolatedDatabaseUrl(`postgres://user:pass@localhost/campus_concurrency_${run}`, 'bad'));
  assert.equal(isolatedDatabaseUrl(`postgres://user:pass@127.0.0.1/campus_concurrency_${run}`, run).name,
    'campus_concurrency_' + run);
});
