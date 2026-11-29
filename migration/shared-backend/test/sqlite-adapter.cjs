'use strict';
const { DatabaseSync } = require('node:sqlite');
const { sqliteSchema } = require('../schema.cjs');

function createTestStore() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const sql of sqliteSchema) db.exec(sql);
  const clean = sql => sql.replace(/\s+FOR\s+UPDATE\s*$/i, '');
  const wrap = () => ({
    async query(sql, params = []) { return db.prepare(clean(sql)).all(...params); },
    async run(sql, params = []) {
      const r = db.prepare(clean(sql)).run(...params);
      return { insertId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
  });
  return {
    ...wrap(),
    async transaction(fn) {
      db.exec('BEGIN IMMEDIATE');
      try { const result = await fn(wrap()); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    },
    close() { db.close(); },
  };
}
module.exports = { createTestStore };
