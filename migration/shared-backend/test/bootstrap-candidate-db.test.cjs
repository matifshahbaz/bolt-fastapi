'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { bootstrapCandidate } = require('../bootstrap-candidate-db.cjs');
const { mysqlSchema } = require('../schema.cjs');

function database(initial = []) {
  const tables = new Set(initial);
  let writes = 0;
  return {
    tables, get writes() { return writes; },
    async query() { return [...tables].map(name => ({ table_name: name })); },
    async run(sql) { writes++; tables.add(/^CREATE TABLE IF NOT EXISTS (shama_[a-z_]+)/.exec(sql)[1]); },
  };
}

test('candidate database initialization is limited to a new, named database', async () => {
  const env = { DB_NAME: 'u688088803_shamaprod' };
  const db = database();
  await assert.rejects(() => bootstrapCandidate(db, { DB_NAME: 'other' }), /Unexpected/);
  await assert.rejects(() => bootstrapCandidate(db, { ...env, SHAMA_ENABLE_PRODUCTION_API: 'true' }), /enabled/);
  assert.equal(db.writes, 0);
  const initialized = await bootstrapCandidate(db, env);
  assert.equal(initialized.tableCount, mysqlSchema.length);
  assert.equal(initialized.created, true);
  const unchanged = await bootstrapCandidate(db, env);
  assert.equal(unchanged.created, false);
  assert.equal(db.writes, mysqlSchema.length);
  const foreign = database(['an_unrelated_table']);
  await assert.rejects(() => bootstrapCandidate(foreign, env), /unexpected/);
  assert.equal(foreign.writes, 0);
});
