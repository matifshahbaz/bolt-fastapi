'use strict';

// This script is for the disposable Hostinger staging database only.
// It refuses every other database and deletes only records it created.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { mysqlSchema } = require('./schema.cjs');
const { createMysqlStore } = require('./mysql.cjs');
const { signingKey } = require('./security.cjs');
const { createAuthService, createContactService } = require('./auth.cjs');
const { createLmsService } = require('./lms.cjs');
const { createPaymentService } = require('./payments.cjs');
const { createAdminService } = require('./admin.cjs');
const { createAuthLimiter } = require('./limits.cjs');
const { createHandler } = require('./handler.cjs');
const { provisionAdmin } = require('./provision-admin.cjs');
const { initializeEmptyDatabase } = require('./init-production-db.cjs');

async function main() {
  if (process.env.DB_NAME !== 'u688088803_shamatest') {
    throw new Error('Refusing to run integration test against a non-staging database');
  }
  const store = createMysqlStore();
  const marker = crypto.randomUUID();
  const testEmail = 'shama-test-' + marker + '@example.invalid';
  const provisionEmail = 'shama-admin-' + marker + '@example.invalid';
  const delivered = [];
  const key = signingKey(process.env);
  const limiter = createAuthLimiter({ store, key });
  const auth = createAuthService({
    store, key, limiter, adminEmails: [testEmail],
    mailer: { async reset(user, token) { delivered.push({ user, token }); } },
  });
  const contact = createContactService({ store });
  const content = { courses: { 'test-course': {
    id: 'test-course', title: 'Test course', subtitle: 'Test', price: 'Rs. 500',
    modules: [
      { id: 'first', lessons: [{ title: 'First' }] },
      { id: 'second', lessons: [{ title: 'Second' }] },
      { id: 'paid', lessons: [{ title: 'Paid' }] },
    ],
  }, 'large-test-course': { id: 'large-test-course', title: 'Large proof test', price: 'Rs. 500', modules: [] } } };
  const lms = createLmsService({ store, content });
  const payments = createPaymentService({ store, lms });
  const admin = createAdminService({ store, lms });
  let contactId = null;
  try {
    for (const sql of mysqlSchema) await store.run(sql);
    // Existing staging databases from the earlier test need this additive column.
    const columns = await store.query("SHOW COLUMNS FROM shama_users LIKE 'is_admin'");
    if (!columns.length) await store.run('ALTER TABLE shama_users ADD COLUMN is_admin BOOLEAN NOT NULL DEFAULT FALSE');
    await assert.rejects(() => initializeEmptyDatabase(store), /non-empty/);
    const provisioned = await provisionAdmin({
      store, name: 'Test Admin', email: provisionEmail, password: 'test-password-123', adminEmails: [provisionEmail],
    });
    const provisionedAuth = createAuthService({ store, key, adminEmails: [provisionEmail] });
    const adminLogin = await provisionedAuth.login({ email: provisionEmail, password: 'test-password-123' });
    assert.equal((await provisionedAuth.currentUser('Bearer ' + adminLogin.access_token, true)).id, provisioned.id);
    await assert.rejects(() => provisionAdmin({
      store, name: 'Test Admin', email: provisionEmail, password: 'test-password-123', adminEmails: [provisionEmail],
    }), { status: 409 });
    await assert.rejects(() => auth.register({ full_name: 'Test Admin', email: testEmail, password: 'test-password-123' }), { status: 403 });
    const signup = createAuthService({ store, key });
    const account = await signup.register({
      full_name: '\u0646\u0645\u0648\u0646\u06c1 \u0637\u0627\u0644\u0628 \u0639\u0644\u0645',
      email: testEmail, password: 'test-password-123', age: 20,
    });
    assert.equal(account.user.email, testEmail);
    assert.equal(account.user.is_admin, false);
    await assert.rejects(() => auth.currentUser('Bearer ' + account.access_token, true), { status: 403 });
    await store.run('UPDATE shama_users SET is_admin = 1 WHERE id = ?', [account.user.id]);
    assert.equal('password_hash' in account.user, false);
    const current = await auth.currentUser('Bearer ' + account.access_token, true);
    assert.equal(current.id, account.user.id);
    await assert.rejects(() => auth.login({ email: testEmail, password: 'wrong-password-123' }), { status: 401 });
    await auth.requestReset({ email: testEmail });
    assert.equal(delivered.length, 1);
    await auth.confirmReset({ token: delivered[0].token, new_password: 'new-test-password-123' });
    await assert.rejects(() => auth.currentUser('Bearer ' + account.access_token), { status: 401 });
    await assert.rejects(() => auth.confirmReset({ token: delivered[0].token, new_password: 'new-test-password-123' }), { status: 400 });
    const currentLogin = await auth.login({ email: testEmail, password: 'new-test-password-123' });
    const saved = await contact.submit({
      name: '\u0646\u0645\u0648\u0646\u06c1', email: testEmail,
      message: '\u06cc\u06c1 \u0627\u06cc\u06a9 \u0622\u0632\u0645\u0627\u0626\u0634\u06cc \u067e\u06cc\u063a\u0627\u0645 \u06c1\u06d2',
    });
    contactId = saved.submission_id;
    const rows = await store.query('SELECT name,message FROM shama_contact_messages WHERE submission_id = ?', [contactId]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].name, '\u0646\u0645\u0648\u0646\u06c1');
    assert.equal((await lms.progress(account.user, 'test-course')).is_enrolled, false);
    await assert.rejects(() => lms.recordProgress(account.user, 'test-course', 'paid', 0, true), { status: 403 });
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cInUAAAAASUVORK5CYII=';
    const submission = await payments.submit(account.user, 'test-course', {
      payment_method: 'jazzcash', proof_filename: 'test.png', proof_data_url: 'data:image/png;base64,' + png,
    });
    assert.equal(submission.status, 'pending');
    assert.equal(submission.amount, 'Rs. 500');
    await assert.rejects(() => payments.submit(account.user, 'test-course', {
      payment_method: 'jazzcash', proof_filename: 'test.png', proof_data_url: 'data:image/png;base64,' + png,
    }), { status: 409 });
    assert.equal((await payments.proof(submission.id)).data.toString('base64'), png);
    // Exercise the documented 4 MiB upload limit against the real MySQL server.
    // This generated test payload contains no user data and is removed below.
    const largeProof = Buffer.alloc(4 * 1024 * 1024);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(largeProof);
    const large = await payments.submit(account.user, 'large-test-course', {
      payment_method: 'jazzcash', proof_filename: 'test-large.png',
      proof_data_url: 'data:image/png;base64,' + largeProof.toString('base64'),
    });
    assert.equal((await payments.proof(large.id)).data.length, largeProof.length);
    assert.equal((await payments.review(current, submission.id, {}, 'approved')).status, 'approved');
    await assert.rejects(() => payments.review(current, submission.id, {}, 'approved'), { status: 409 });
    assert.equal((await lms.recordProgress(account.user, 'test-course', 'paid', 0, true)).completed_lessons, 1);
    const students = await admin.listStudents('test-course', testEmail);
    assert.equal(students.length, 1);
    assert.equal(students[0].completed_lessons, 1);
    assert.equal((await admin.changeStatus(account.user.id, 'test-course', { status: 'inactive' })).status, 'inactive');
    await assert.rejects(() => lms.recordProgress(account.user, 'test-course', 'paid', 0, true), { status: 403 });
    assert.equal((await admin.grant({ email: testEmail, course_id: 'test-course' })).status, 'active');
    await admin.remove(account.user.id, 'test-course');
    const handler = createHandler({
      store, key, content, catalogs: { 'course-finder': [{ id: 1 }] },
      env: { SHAMA_ADMIN_EMAILS_RAW: testEmail },
    });
    const profile = await handler(new Request('https://stage.example.invalid/api/v1/auth/me', {
      headers: { Authorization: 'Bearer ' + currentLogin.access_token },
    }), ['auth', 'me']);
    assert.equal(profile.status, 200);
    assert.equal((await profile.json()).email, testEmail);
    const unauthenticated = await handler(new Request('https://stage.example.invalid/api/v1/lms/admin/students?course_id=test-course'),
      ['lms', 'admin', 'students']);
    assert.equal(unauthenticated.status, 401);
    const finder = await handler(new Request('https://stage.example.invalid/api/v1/course-finder'), ['course-finder']);
    assert.equal((await finder.json()).length, 1);
    const stage = createHandler({
      store, key, content, catalogs: { 'course-finder': [] },
      env: { SHAMA_READONLY_STAGE: 'true' },
    });
    const denied = await stage(new Request('https://stage.example.invalid/api/v1/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    }), ['contact']);
    assert.equal(denied.status, 503);
    console.log('PASS: Isolated MySQL account, reset, Urdu contact, payment, enrollment, progress and API authorization tests.');
  } finally {
    // The email and submission ID are generated in this invocation.
    try { if (contactId) await store.run('DELETE FROM shama_contact_messages WHERE submission_id = ?', [contactId]); } catch (_error) {}
    try { await store.run('DELETE FROM shama_users WHERE email = ?', [testEmail]); } catch (_error) {}
    try { await store.run('DELETE FROM shama_users WHERE email = ?', [provisionEmail]); } catch (_error) {}
    try { await limiter.clear('login', testEmail); await limiter.clear('reset', testEmail); } catch (_error) {}
    await store.close();
  }
}

main().catch(error => {
  // Do not put connection strings, SQL parameters or personal data into build logs.
  console.error('STAGING INTEGRATION FAILED:', error.code || error.name || 'Error');
  process.exitCode = 1;
});
