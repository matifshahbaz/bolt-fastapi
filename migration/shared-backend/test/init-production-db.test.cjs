'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { initializeEmptyDatabase } = require('../init-production-db.cjs');
const { mysqlSchema } = require('../schema.cjs');

test('database initialization refuses to alter an existing database', async () => {
  let writes = 0;
  const existing = { async query() { return [{ table: 'some_existing_table' }]; }, async run() { writes++; } };
  await assert.rejects(() => initializeEmptyDatabase(existing), /non-empty/);
  assert.equal(writes, 0);
  const empty = { async query() { return []; }, async run(sql) { assert.match(sql, /^CREATE TABLE IF NOT EXISTS shama_/); writes++; } };
  assert.equal(await initializeEmptyDatabase(empty), mysqlSchema.length);
  assert.equal(writes, mysqlSchema.length);
});
