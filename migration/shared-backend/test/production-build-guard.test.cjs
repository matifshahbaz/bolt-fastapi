'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { assertProductionBuild } = require('../production-build-guard.cjs');

test('a production build requires complete private configuration', () => {
  const env = { SHAMA_ENABLE_PRODUCTION_API: 'true', DB_NAME: 'real_candidate', DB_HOST: '127.0.0.1',
    DB_USER: 'example', DB_PASSWORD: 'test-only-long-database-password', SHAMA_ADMIN_EMAILS_RAW: 'test@example.invalid',
    SHAMA_FRONTEND_BASE_URL: 'https://shama.pk', SHAMA_CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN: 'customer-example' };
  const mailer = () => ({ reset() {} });
  assert.equal(assertProductionBuild(env, mailer), true);
  assert.throws(() => assertProductionBuild({ ...env, DB_PASSWORD: '' }, mailer));
  assert.throws(() => assertProductionBuild({ ...env, DB_HOST: 'public.example.invalid' }, mailer));
  assert.throws(() => assertProductionBuild({ ...env, SHAMA_ADMIN_EMAILS_RAW: '' }, mailer));
  assert.throws(() => assertProductionBuild(env, () => null));
});
