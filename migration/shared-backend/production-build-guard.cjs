'use strict';
const { productionReadiness } = require('./production-readiness.cjs');
const { signingKey } = require('./security.cjs');

function assertProductionBuild(env, makeMailer) {
  productionReadiness(env, makeMailer);
  for (const name of ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME']) {
    if (!env[name]) throw new Error('Production database configuration is incomplete');
  }
  if (!['127.0.0.1', 'localhost'].includes(env.DB_HOST)) throw new Error('Production database host is invalid');
  signingKey(env);
  return true;
}
module.exports = { assertProductionBuild };
