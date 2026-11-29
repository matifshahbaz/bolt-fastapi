'use strict';

// One-time bootstrap for the separate, newly provisioned release candidate.
// It never alters tables in an existing or enabled production database.
const { createMysqlStore } = require('./mysql.cjs');
const { initializeEmptyDatabase } = require('./init-production-db.cjs');
const { mysqlSchema } = require('./schema.cjs');
const expected = mysqlSchema.map(sql => {
  const match = /^CREATE TABLE IF NOT EXISTS (shama_[a-z_]+)/.exec(sql);
  if (!match) throw new Error('Unexpected schema statement');
  return match[1];
});

async function existingTables(store) {
  const rows = await store.query('SHOW TABLES');
  return rows.map(row => String(Object.values(row)[0])).sort();
}

async function bootstrapCandidate(store, env) {
  if (env.DB_NAME !== 'u688088803_shamaprod') throw new Error('Unexpected candidate database');
  const before = await existingTables(store);
  if (!before.length) {
    if (env.SHAMA_ENABLE_PRODUCTION_API === 'true') throw new Error('Refusing to initialize an enabled production database');
    await initializeEmptyDatabase(store);
  }
  const after = await existingTables(store);
  if (JSON.stringify(after) !== JSON.stringify([...expected].sort())) throw new Error('Database contains unexpected or missing tables');
  return { created: before.length === 0, tableCount: after.length };
}

async function main() {
  const store = createMysqlStore();
  try {
    const result = await bootstrapCandidate(store, process.env);
    console.log('PASS: Candidate database is ready with ' + result.tableCount + ' tables; ' +
      (result.created ? 'initialized an empty database.' : 'existing tables left unchanged.'));
  } finally { await store.close(); }
}

if (require.main === module) main().catch(() => {
  console.error('Candidate database bootstrap stopped; no existing tables were intentionally changed.');
  process.exitCode = 1;
});
module.exports = { bootstrapCandidate };
