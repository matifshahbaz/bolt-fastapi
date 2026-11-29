'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createTestStore } = require('./sqlite-adapter.cjs');
const { createHandler } = require('../handler.cjs');

const content = {
  categories: [], featured_course: { id: 'example' }, articles: [],
  stream_customer_subdomain: 'customer-test',
  stream_lesson_video_map: { example: { 'paid:0': 'testvideo' } },
  courses: { example: {
    id: 'example', title: 'Example', subtitle: 'Example', price: 'Rs. 500',
    modules: [
      { id: 'free-a', lessons: [{ title: 'A' }] },
      { id: 'free-b', lessons: [{ title: 'B' }] },
      { id: 'paid', lessons: [{ title: 'C' }] },
    ],
  } },
};
const catalogs = { 'course-finder': [{ id: 1 }], 'university-finder': [], 'scholarship-finder': [] };
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cInUAAAAASUVORK5CYII=';

test('API routes enforce authorization and keep payment proof private', async () => {
  const store = createTestStore();
  const handler = createHandler({ store, key: Buffer.alloc(32, 4), content, catalogs, env: { SHAMA_ADMIN_EMAILS_RAW: 'admin@example.invalid' } });
  async function call(path, method = 'GET', body = undefined, token = null) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    const request = new Request('https://stage.example.invalid/api/v1/' + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    return handler(request, path.split('?')[0].split('/'));
  }
  try {
    assert.equal((await call('course-finder')).status, 200);
    assert.equal((await call('__proto__')).status, 404);
    assert.equal((await call('auth/me')).status, 401);
    const userResp = await call('auth/register', 'POST', { full_name: 'Test Student', email: 'student@example.invalid', password: 'test-password-123' });
    assert.equal(userResp.status, 200);
    const user = await userResp.json();
    const reserved = await call('auth/register', 'POST', { full_name: 'Test Admin', email: 'admin@example.invalid', password: 'test-password-123' });
    assert.equal(reserved.status, 403);
    const { hashPassword } = require('../security.cjs');
    await store.run('INSERT INTO shama_users (full_name,email,password_hash,is_admin,created_at) VALUES (?,?,?,?,?)',
      ['Test Admin', 'admin@example.invalid', await hashPassword('test-password-123'), 1, '2026-11-29 00:00:00.000']);
    const adminResp = await call('auth/login', 'POST', { email: 'admin@example.invalid', password: 'test-password-123' });
    const admin = await adminResp.json();
    assert.equal(admin.user.is_admin, true);
    assert.equal((await call('lms/admin/students?course_id=example', 'GET', undefined, user.access_token)).status, 403);
    assert.equal((await call('lms/admin/students?course_id=example')).status, 401);
    assert.equal((await call('lms/courses/example/modules/paid/lessons/0', 'POST', { completed: true }, user.access_token)).status, 403);
    const created = await call('lms/courses/example/payment-submissions', 'POST', {
      payment_method: 'jazzcash', proof_filename: 'test.png', proof_data_url: 'data:image/png;base64,' + png,
    }, user.access_token);
    assert.equal(created.status, 200);
    const payment = await created.json();
    assert.equal(payment.status, 'pending');
    assert.equal((await call('lms/admin/payment-submissions/' + payment.id + '/proof', 'GET', undefined, user.access_token)).status, 403);
    const proof = await call('lms/admin/payment-submissions/' + payment.id + '/proof', 'GET', undefined, admin.access_token);
    assert.equal(proof.status, 200);
    assert.equal(Buffer.from(await proof.arrayBuffer()).toString('base64'), png);
    assert.equal((await call('lms/admin/payment-submissions/' + payment.id + '/approve', 'POST', {}, admin.access_token)).status, 200);
    const lesson = await call('lms/courses/example/modules/paid/lessons/0', 'POST', { completed: true }, user.access_token);
    assert.equal(lesson.status, 200);
    assert.equal((await lesson.json()).completed_lessons, 1);
    assert.equal((await call('lms/courses/example/modules/paid/lessons/0/playback', 'GET', undefined, user.access_token)).status, 200);
    assert.equal((await call('lms/admin/students/' + user.user.id + '/courses/example/enrollment', 'DELETE', undefined, user.access_token)).status, 403);
    assert.equal((await call('lms/admin/students/' + user.user.id + '/courses/example/enrollment', 'DELETE', undefined, admin.access_token)).status, 200);
    assert.equal((await call('lms/courses/example/modules/paid/lessons/0', 'POST', { completed: true }, user.access_token)).status, 403);
    assert.equal((await call('contact', 'POST', { name: 'Test Person', email: 'contact@example.invalid', message: 'A test contact message.' })).status, 200);
    const tooLarge = await call('auth/login', 'POST', { email: 'student@example.invalid', password: 'x'.repeat(17000) });
    assert.equal(tooLarge.status, 413);
  } finally { store.close(); }
});

test('read-only staging mode blocks changes while keeping public finder data available', async () => {
  const store = createTestStore();
  try {
    const handler = createHandler({ store, key: Buffer.alloc(32, 4), content, catalogs, env: { SHAMA_READONLY_STAGE: 'true' } });
    const post = new Request('https://stage.example.invalid/api/v1/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({}),
    });
    assert.equal((await handler(post, ['contact'])).status, 503);
    const get = new Request('https://stage.example.invalid/api/v1/course-finder');
    assert.equal((await handler(get, ['course-finder'])).status, 200);
  } finally { store.close(); }
});

test('legacy API allows only Shama origins and safe preflight headers', async () => {
  const store = createTestStore();
  try {
    const handler = createHandler({ store, key: Buffer.alloc(32, 4), content, catalogs, env: { SHAMA_READONLY_STAGE: 'true' } });
    const request = new Request('https://api.shama.pk/api/v1/course-finder', { headers: { Origin: 'https://shama.pk' } });
    const response = await handler(request, ['course-finder']);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://shama.pk');
    assert.match(response.headers.get('vary'), /Origin/i);
    const preflight = new Request('https://api.shama.pk/api/v1/auth/login', {
      method: 'OPTIONS', headers: { Origin: 'https://www.shama.pk', 'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'authorization, content-type' },
    });
    const accepted = await handler(preflight, ['auth', 'login']);
    assert.equal(accepted.status, 204);
    assert.equal(accepted.headers.get('access-control-allow-origin'), 'https://www.shama.pk');
    const blocked = new Request('https://api.shama.pk/api/v1/auth/login', {
      method: 'OPTIONS', headers: { Origin: 'https://shama.pk.evil.example', 'Access-Control-Request-Method': 'POST' },
    });
    assert.equal((await handler(blocked, ['auth', 'login'])).status, 403);
    const strangeHeader = new Request('https://api.shama.pk/api/v1/auth/login', {
      method: 'OPTIONS', headers: { Origin: 'https://shama.pk', 'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'x-unexpected' },
    });
    assert.equal((await handler(strangeHeader, ['auth', 'login'])).status, 403);
    const foreign = new Request('https://api.shama.pk/api/v1/course-finder', { headers: { Origin: 'https://other.example' } });
    assert.equal((await handler(foreign, ['course-finder'])).headers.get('access-control-allow-origin'), null);
  } finally { store.close(); }
});
