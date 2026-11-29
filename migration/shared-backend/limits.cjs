'use strict';
const crypto = require('node:crypto');
const { ApiError, apiTime, dbTime } = require('./security.cjs');

function createAuthLimiter({ store, key, now = () => new Date() }) {
  const keyFor = (kind, email) => crypto.createHmac('sha256', key).update(kind + '\0' + email).digest('hex');
  async function check(kind, email, maxHits, windowMs) {
    const id = keyFor(kind, email);
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        await store.transaction(async tx => {
          const stamp = now();
          const row = (await tx.query('SELECT hits,window_start FROM shama_auth_limits WHERE key_hash = ? FOR UPDATE', [id]))[0];
          if (!row) {
            await tx.run('INSERT INTO shama_auth_limits (key_hash,hits,window_start) VALUES (?,?,?)', [id, 1, dbTime(stamp)]);
          } else if (stamp.getTime() - new Date(apiTime(row.window_start)).getTime() >= windowMs) {
            await tx.run('UPDATE shama_auth_limits SET hits = ?,window_start = ? WHERE key_hash = ?', [1, dbTime(stamp), id]);
          } else if (Number(row.hits) >= maxHits) {
            throw new ApiError(429, 'Too many attempts. Please try again later.');
          } else {
            await tx.run('UPDATE shama_auth_limits SET hits = ? WHERE key_hash = ?', [Number(row.hits) + 1, id]);
          }
        });
        return;
      } catch (error) {
        if (error instanceof ApiError) throw error;
        const retryable = error && (['ER_DUP_ENTRY', 'ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(error.code) || /UNIQUE constraint failed/i.test(error.message || ''));
        if (!retryable || attempt === 2) throw error;
      }
    }
  }
  async function clear(kind, email) {
    await store.run('DELETE FROM shama_auth_limits WHERE key_hash = ?', [keyFor(kind, email)]);
  }
  return { check, clear };
}
module.exports = { createAuthLimiter };
