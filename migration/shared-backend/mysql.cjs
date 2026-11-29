'use strict';

// Values are provided by the host at runtime, never bundled into frontend code.
function createMysqlStore(env = process.env) {
  if (!env.DB_HOST || !env.DB_USER || !env.DB_PASSWORD || !env.DB_NAME) {
    throw new Error('Database configuration is incomplete');
  }
  if (!['127.0.0.1', 'localhost'].includes(env.DB_HOST)) {
    throw new Error('The Hostinger database must use a local host address');
  }
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: '127.0.0.1',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    charset: 'utf8mb4',
    timezone: 'Z',
    dateStrings: true,
    connectionLimit: 4,
    waitForConnections: true,
    enableKeepAlive: true,
  });
  const wrap = executor => ({
    async query(sql, params = []) {
      const [rows] = await executor.execute(sql, params);
      return rows;
    },
    async run(sql, params = []) {
      const [result] = await executor.execute(sql, params);
      return { insertId: result.insertId, changes: result.affectedRows };
    },
  });
  return {
    ...wrap(pool),
    async transaction(fn) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const result = await fn(wrap(conn));
        await conn.commit();
        return result;
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }
    },
    async close() { await pool.end(); },
  };
}

module.exports = { createMysqlStore };
