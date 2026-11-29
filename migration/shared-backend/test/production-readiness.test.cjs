'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { productionReadiness, prepareRuntime } = require('../production-readiness.cjs');

const ready = {
  SHAMA_ENABLE_PRODUCTION_API: 'true', DB_NAME: 'separate_production_database',
  SHAMA_ADMIN_EMAILS_RAW: 'admin@example.invalid', SHAMA_FRONTEND_BASE_URL: 'https://shama.pk',
  SHAMA_CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN: 'customer-example',
};
const mailer = () => ({ reset() {} });

test('production configuration fails closed until the separate database and services are ready', () => {
  assert.equal(productionReadiness(ready, mailer).env, ready);
  assert.throws(() => productionReadiness({ ...ready, SHAMA_ENABLE_PRODUCTION_API: 'false' }, mailer));
  assert.throws(() => productionReadiness({ ...ready, DB_NAME: 'u688088803_shamatest' }, mailer));
  assert.throws(() => productionReadiness({ ...ready, SHAMA_ADMIN_EMAILS_RAW: '' }, mailer));
  assert.throws(() => productionReadiness({ ...ready, SHAMA_FRONTEND_BASE_URL: 'https://elsewhere.invalid' }, mailer));
  assert.throws(() => productionReadiness(ready, () => null));
  assert.throws(() => productionReadiness({ ...ready, SHAMA_CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN: '' }, mailer));
  assert.throws(() => productionReadiness({ ...ready, SHAMA_CLOUDFLARE_STREAM_REQUIRE_SIGNED_URLS: 'true' }, mailer));
});

test('a candidate without the production flag always blocks writes', () => {
  const preview = prepareRuntime({ SHAMA_READONLY_STAGE: 'false' }, () => { throw new Error('Mailer should not be used'); });
  assert.equal(preview.preview, true);
  assert.equal(preview.env.SHAMA_READONLY_STAGE, 'true');
  assert.equal(preview.mailer, null);
  assert.equal(prepareRuntime(ready, mailer).preview, false);
  const forced = prepareRuntime(ready, () => { throw new Error('Mailer must not run on preview hosts'); }, true);
  assert.equal(forced.preview, true);
  assert.equal(forced.env.SHAMA_READONLY_STAGE, 'true');
});
