'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createTestStore } = require('./sqlite-adapter.cjs');
const { provisionAdmin } = require('../provision-admin.cjs');
const { createAuthService } = require('../auth.cjs');

test('administrators need explicit provisioning and existing accounts are never promoted', async () => {
  const store = createTestStore();
  const key = Buffer.alloc(32, 4);
  const target = { store, name: 'Example Administrator', email: 'admin@example.invalid', password: 'example-password-123' };
  try {
    await assert.rejects(() => provisionAdmin({ ...target, adminEmails: [] }), { status: 403 });
    const current = createAuthService({ store, key, adminEmails: [target.email] });
    await assert.rejects(() => current.register({ full_name: target.name, email: target.email, password: target.password }), { status: 403 });
    const created = await provisionAdmin({ ...target, adminEmails: [target.email] });
    const login = await current.login({ email: target.email, password: target.password });
    assert.equal(login.user.id, created.id);
    assert.equal((await current.currentUser('Bearer ' + login.access_token, true)).is_admin, true);
    await assert.rejects(() => provisionAdmin({ ...target, adminEmails: [target.email] }), { status: 409 });

    const signup = createAuthService({ store, key });
    const existing = await signup.register({ full_name: 'Existing User', email: 'existing@example.invalid', password: target.password });
    await assert.rejects(() => provisionAdmin({ ...target, email: existing.user.email, adminEmails: [existing.user.email] }), { status: 409 });
    const stillNotAdmin = createAuthService({ store, key, adminEmails: [existing.user.email] });
    await assert.rejects(() => stillNotAdmin.currentUser('Bearer ' + existing.access_token, true), { status: 403 });
  } finally { store.close(); }
});
