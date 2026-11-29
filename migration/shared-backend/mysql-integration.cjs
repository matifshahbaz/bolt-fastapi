'use strict';

// This script is for the disposable Hostinger staging database only.
// It refuses every other database and deletes only records it created.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const { mysqlSchema } = require('./schema.cjs');
const { createMysqlStore } = require('./mysql.cjs');
const { signingKey } = require('./security.cjs');
const { createAuthService, createContactService } = require('./auth.cjs');

function emitLockChanges() {
  const original = JSON.parse(fs.readFileSync('migration/shared-backend/original-lock.json', 'utf8'));
  const updated = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
  const entries = {};
  for (const [name, value] of Object.entries(updated.packages || {})) {
    if (JSON.stringify(value) !== JSON.stringify((original.packages || {})[name])) entries[name] = value;
  }
  const removed = Object.keys(original.packages || {}).filter(name => !(name in (updated.packages || {})));
  const payload = JSON.stringify({ lockfileVersion: updated.lockfileVersion, entries, removed });
  for (const value of Object.values(entries)) {
    if (typeof value.resolved === 'string' && value.resolved.startsWith('http')) {
      const url = new URL(value.resolved);
      if (url.username || url.password) throw new Error('Unexpected authenticated URL in lockfile');
    }
  }
  const encoded = Buffer.from(payload).toString('base64');
  console.log('SHAMA_LOCK_DIFF_BEGIN ' + encoded.length);
  for (let i = 0; i < encoded.length; i += 2000) {
    console.log('SHAMA_LOCK_DIFF_PART ' + encoded.slice(i, i + 2000));
  }
  console.log('SHAMA_LOCK_DIFF_END');
}

async function main() {
  emitLockChanges();
  if (process.env.DB_NAME !== 'u688088803_shamatest') {
    throw new Error('Refusing to run integration test against a non-staging database');
  }
  const store = createMysqlStore();
  const marker = crypto.randomUUID();
  const testEmail = 'shama-test-' + marker + '@example.invalid';
  const delivered = [];
  const auth = createAuthService({
    store, key: signingKey(process.env), adminEmails: [testEmail],
    mailer: { async reset(user, token) { delivered.push({ user, token }); } },
  });
  const contact = createContactService({ store });
  let contactId = null;
  try {
    for (const sql of mysqlSchema) await store.run(sql);
    const account = await auth.register({
      full_name: '\u0646\u0645\u0648\u0646\u06c1 \u0637\u0627\u0644\u0628 \u0639\u0644\u0645',
      email: testEmail, password: 'test-password-123', age: 20,
    });
    assert.equal(account.user.email, testEmail);
    assert.equal(account.user.is_admin, true);
    assert.equal('password_hash' in account.user, false);
    const current = await auth.currentUser('Bearer ' + account.access_token, true);
    assert.equal(current.id, account.user.id);
    await assert.rejects(() => auth.login({ email: testEmail, password: 'wrong-password-123' }), { status: 401 });
    await auth.requestReset({ email: testEmail });
    assert.equal(delivered.length, 1);
    await auth.confirmReset({ token: delivered[0].token, new_password: 'new-test-password-123' });
    await assert.rejects(() => auth.confirmReset({ token: delivered[0].token, new_password: 'new-test-password-123' }), { status: 400 });
    await auth.login({ email: testEmail, password: 'new-test-password-123' });
    const saved = await contact.submit({
      name: '\u0646\u0645\u0648\u0646\u06c1', email: testEmail,
      message: '\u06cc\u06c1 \u0627\u06cc\u06a9 \u0622\u0632\u0645\u0627\u0626\u0634\u06cc \u067e\u06cc\u063a\u0627\u0645 \u06c1\u06d2',
    });
    contactId = saved.submission_id;
    const rows = await store.query('SELECT name,message FROM shama_contact_messages WHERE submission_id = ?', [contactId]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].name, '\u0646\u0645\u0648\u0646\u06c1');
    console.log('PASS: Isolated MySQL account, admin, reset and Urdu contact tests.');
  } finally {
    // The email and submission ID are generated in this invocation.
    try { if (contactId) await store.run('DELETE FROM shama_contact_messages WHERE submission_id = ?', [contactId]); } catch (_error) {}
    try { await store.run('DELETE FROM shama_users WHERE email = ?', [testEmail]); } catch (_error) {}
    await store.close();
  }
}

main().catch(error => {
  // Do not put connection strings, SQL parameters or personal data into build logs.
  console.error('STAGING INTEGRATION FAILED:', error.code || error.name || 'Error');
  process.exitCode = 1;
});
