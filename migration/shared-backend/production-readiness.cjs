'use strict';

// Fail closed until the new database and private service settings are ready.
const v = require('./validation.cjs');
const { createMailer } = require('./mailer.cjs');

function productionReadiness(env, makeMailer = createMailer) {
  if (env.SHAMA_ENABLE_PRODUCTION_API !== 'true') throw new Error('Production API is not enabled');
  if (!env.DB_NAME || env.DB_NAME === 'u688088803_shamatest') throw new Error('A separate production database is required');
  const admins = String(env.SHAMA_ADMIN_EMAILS_RAW || '').split(',').map(x => x.trim()).filter(Boolean);
  if (!admins.length) throw new Error('Production administrator email is not configured');
  for (const email of admins) v.email(email);
  if (env.SHAMA_FRONTEND_BASE_URL !== 'https://shama.pk') throw new Error('Production frontend origin is not configured');
  const mailer = makeMailer(env);
  if (!mailer) throw new Error('Production email is not configured');
  if (!/^[a-z0-9-]+$/i.test(env.SHAMA_CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN || '')) {
    throw new Error('Production video delivery is not configured');
  }
  if (String(env.SHAMA_CLOUDFLARE_STREAM_REQUIRE_SIGNED_URLS || 'false').toLowerCase() === 'true' &&
      (!env.SHAMA_CLOUDFLARE_STREAM_SIGNING_KEY_ID || !env.SHAMA_CLOUDFLARE_STREAM_SIGNING_KEY_SECRET)) {
    throw new Error('Production video signing is not configured');
  }
  return { env, mailer };
}

function prepareRuntime(env, makeMailer = createMailer, forcePreview = false) {
  // A newly provisioned candidate is always read-only, even if another
  // environment variable attempts to disable the read-only safeguard.
  if (forcePreview || env.SHAMA_ENABLE_PRODUCTION_API !== 'true') {
    return { env: { ...env, SHAMA_READONLY_STAGE: 'true' }, mailer: null, preview: true };
  }
  return { ...productionReadiness(env, makeMailer), preview: false };
}

module.exports = { productionReadiness, prepareRuntime };
