'use strict';

// Production candidate only; never used by the read-only staging entry point.
const { createMysqlStore } = require('./mysql.cjs');
const { signingKey } = require('./security.cjs');
const { createHandler } = require('./handler.cjs');
const { buildPublicContent } = require('./public-content.cjs');
const { productionReadiness } = require('./production-readiness.cjs');
const { catalogs } = require('./catalogs.cjs');

const handlerKey = Symbol.for('shama.shared-production-handler');
async function handle(request, path, publicData) {
  try {
    if (!globalThis[handlerKey]) {
      const { env, mailer } = productionReadiness(process.env);
      const store = createMysqlStore(env);
      try {
        const content = buildPublicContent(publicData);
        globalThis[handlerKey] = createHandler({ store, key: signingKey(env), env, content, catalogs, mailer });
      } catch (error) {
        await store.close();
        throw error;
      }
    }
    return await globalThis[handlerKey](request, path);
  } catch (_error) {
    console.error('Shama production API is not ready');
    return Response.json({ detail: 'Service temporarily unavailable' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' },
    });
  }
}
module.exports = { handle };
