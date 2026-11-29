'use strict';
const { createMysqlStore } = require('./mysql.cjs');
const { signingKey } = require('./security.cjs');
const { createMailer } = require('./mailer.cjs');
const { createHandler } = require('./handler.cjs');
const { buildPublicContent } = require('./public-content.cjs');
const { catalogs } = require('./catalogs.cjs');

const handlerKey = Symbol.for('shama.shared-stage-handler');
async function handle(request, path, publicData) {
  try {
    if (!globalThis[handlerKey]) {
      const store = createMysqlStore(process.env);
      // This entry point is deliberately staging-only. A production release
      // must replace it after a separate configuration and security review.
      const env = { ...process.env, SHAMA_READONLY_STAGE: 'true' };
      try {
        const content = buildPublicContent(publicData);
        globalThis[handlerKey] = createHandler({ store, key: signingKey(env), env, content, catalogs, mailer: createMailer(env) });
      } catch (error) {
        await store.close();
        throw error;
      }
    }
    return await globalThis[handlerKey](request, path);
  } catch (_error) {
    console.error('Shama API initialization failed');
    return Response.json({ detail: 'Service temporarily unavailable' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' },
    });
  }
}
module.exports = { handle };
