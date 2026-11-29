'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { createMysqlStore } = require('./mysql.cjs');
const { signingKey } = require('./security.cjs');
const { createHandler } = require('./handler.cjs');
const { provisionAdmin } = require('./provision-admin.cjs');
const { createAuthLimiter } = require('./limits.cjs');

// Internal test only: synthetic accounts and messages, no external email.
async function exerciseCandidate({ store, key }) {
  const marker = crypto.randomUUID();
  const studentEmail = 'shama-candidate-student-' + marker + '@example.invalid';
  const adminEmail = 'shama-candidate-admin-' + marker + '@example.invalid';
  const delivered = [];
  const limiter = createAuthLimiter({ store, key });
  const content = { categories: [], articles: [], featured_course: null, courses: {
    'migration-test-course': { id: 'migration-test-course', title: 'Test', price: 'Rs. 500', modules: [
      { id: 'free-one', lessons: [{ title: 'One' }] }, { id: 'free-two', lessons: [{ title: 'Two' }] },
      { id: 'paid', lessons: [{ title: 'Paid' }] },
    ] },
  } };
  const handler = createHandler({ store, key, content, catalogs: {}, env: { SHAMA_ADMIN_EMAILS_RAW: adminEmail },
    mailer: { async reset(user, token) { delivered.push({ user, token }); } } });
  async function call(path, method = 'GET', body, token) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const request = new Request('https://candidate.example.invalid/api/v1/' + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    return handler(request, path.split('?')[0].split('/'));
  }
  try {
    const registered = await call('auth/register', 'POST', { full_name: 'Test Student', email: studentEmail, password: 'test-password-123' });
    assert.equal(registered.status, 200);
    const account = await registered.json();
    assert.equal(account.user.is_admin, false);
    await provisionAdmin({ store, name: 'Test Admin', email: adminEmail, password: 'test-password-123', adminEmails: [adminEmail] });
    const adminLogin = await call('auth/login', 'POST', { email: adminEmail, password: 'test-password-123' });
    assert.equal(adminLogin.status, 200);
    const admin = await adminLogin.json();
    assert.equal(admin.user.is_admin, true);
    assert.equal((await call('lms/admin/students?course_id=migration-test-course', 'GET', undefined, account.access_token)).status, 403);
    const contact = await call('contact', 'POST', { name: 'Test Visitor', email: studentEmail, message: 'Temporary migration test message.' });
    assert.equal(contact.status, 200);
    assert.equal((await store.query('SELECT submission_id FROM shama_contact_messages WHERE email = ?', [studentEmail])).length, 1);
    assert.equal((await call('auth/password-reset/request', 'POST', { email: studentEmail })).status, 200);
    assert.equal(delivered.length, 1);
    assert.equal((await call('auth/password-reset/confirm', 'POST', { token: delivered[0].token, new_password: 'new-test-password-123' })).status, 200);
    assert.equal((await call('auth/me', 'GET', undefined, account.access_token)).status, 401);
    const studentLogin = await call('auth/login', 'POST', { email: studentEmail, password: 'new-test-password-123' });
    assert.equal(studentLogin.status, 200);
    const student = await studentLogin.json();
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cInUAAAAASUVORK5CYII=';
    const submitted = await call('lms/courses/migration-test-course/payment-submissions', 'POST', {
      payment_method: 'jazzcash', proof_filename: 'test.png', proof_data_url: 'data:image/png;base64,' + png,
    }, student.access_token);
    assert.equal(submitted.status, 200);
    const payment = await submitted.json();
    assert.equal(payment.status, 'pending');
    assert.equal((await call('lms/admin/payment-submissions/' + payment.id + '/approve', 'POST', {}, admin.access_token)).status, 200);
    const progress = await call('lms/courses/migration-test-course/modules/paid/lessons/0', 'POST', { completed: true }, student.access_token);
    assert.equal(progress.status, 200);
    assert.equal((await progress.json()).completed_lessons, 1);
  } finally {
    await store.run('DELETE FROM shama_contact_messages WHERE email = ?', [studentEmail]);
    await store.run('DELETE FROM shama_users WHERE email = ?', [studentEmail]);
    await store.run('DELETE FROM shama_users WHERE email = ?', [adminEmail]);
    await limiter.clear('login', studentEmail);
    await limiter.clear('login', adminEmail);
    await limiter.clear('reset', studentEmail);
    assert.equal((await store.query('SELECT id FROM shama_users WHERE email = ? OR email = ?', [studentEmail, adminEmail])).length, 0);
    assert.equal((await store.query('SELECT id FROM shama_contact_messages WHERE email = ?', [studentEmail])).length, 0);
  }
}

async function main() {
  if (process.env.DB_NAME !== 'u688088803_shamaprod' || process.env.SHAMA_ENABLE_PRODUCTION_API === 'true') {
    throw new Error('Refusing to run test on an unexpected or enabled database');
  }
  const store = createMysqlStore();
  try {
    await exerciseCandidate({ store, key: signingKey(process.env) });
    console.log('PASS: Candidate database account, reset, contact, payment and course actions; synthetic records removed.');
  } finally { await store.close(); }
}

if (require.main === module) main().catch(error => {
  console.error('Candidate database check failed:', error.code || error.name || 'Error');
  process.exitCode = 1;
});
module.exports = { exerciseCandidate };
