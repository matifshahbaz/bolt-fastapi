'use strict';

// Production candidate only; never used by the read-only staging entry point.
const { createMysqlStore } = require('./mysql.cjs');
const { signingKey } = require('./security.cjs');
const { createHandler } = require('./handler.cjs');
const { buildPublicContent } = require('./public-content.cjs');
const { prepareRuntime } = require('./production-readiness.cjs');
const { isLiveHost } = require('./production-host.cjs');
const { catalogs } = require('./catalogs.cjs');

const productionKey = Symbol.for('shama.shared-production-handler');
const previewKey = Symbol.for('shama.shared-candidate-preview-handler');
async function handle(request, path, publicData) {
  try {
    const forcePreview = !isLiveHost(request.headers.get('host'));
    const handlerKey = forcePreview ? previewKey : productionKey;
    if (!globalThis[handlerKey]) {
      const { env, mailer } = prepareRuntime(process.env, undefined, forcePreview);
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
