'use strict';

// Initial setup for a new, dedicated database. Never run this over an
// existing database, and never use it to migrate existing customer data.
const { createMysqlStore } = require('./mysql.cjs');
const { mysqlSchema } = require('./schema.cjs');

async function initializeEmptyDatabase(store) {
  const existing = await store.query('SHOW TABLES');
  if (existing.length) throw new Error('Refusing to initialize a non-empty database');
  for (const statement of mysqlSchema) await store.run(statement);
  return mysqlSchema.length;
}

async function main() {
  if (process.env.SHAMA_INIT_EMPTY_DB !== 'true' || !process.env.DB_NAME ||
      process.env.DB_NAME === 'u688088803_shamatest') {
    throw new Error('Explicit new production database confirmation is required');
  }
  const store = createMysqlStore();
  try {
    const count = await initializeEmptyDatabase(store);
    console.log('Created ' + count + ' Shama database tables.');
  } finally { await store.close(); }
}

if (require.main === module) main().catch(() => {
  console.error('Database initialization stopped. Confirm the database is new and empty.');
  process.exitCode = 1;
});

module.exports = { initializeEmptyDatabase };
