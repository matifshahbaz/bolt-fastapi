'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { catalogs } = require('../catalogs.cjs');
const { fingerprint } = require('../finder-catalogs.cjs');
const { createHandler } = require('../handler.cjs');

test('read-only API returns exactly the public VPS finder records', async () => {
  const expected = {
    'course-finder': [263, 'e99f1495485e19e856fcc5ac26d4adcfefdaba58b16134af41b49bbb5b440f27'],
    'university-finder': [761, 'cb60f67cd1412c6b6ecbf800028a91bdce26382b1082434c70c5b4f646b8742c'],
    'scholarship-finder': [10, '3735a72c324ea88c42b945485464d747f1e87b44b8182e9e5fa1b35200b8b002'],
  };
  const store = { async query() { throw new Error('Unexpected database query'); },
    async run() { throw new Error('Unexpected database write'); },
    async transaction() { throw new Error('Unexpected transaction'); } };
  const content = { courses: {}, categories: [], articles: [], featured_course: null };
  const handler = createHandler({ store, key: Buffer.alloc(32, 7), content, catalogs, env: { SHAMA_READONLY_STAGE: 'true' } });
  for (const [name, [count, hash]] of Object.entries(expected)) {
    const request = new Request('https://preview.example.invalid/api/v1/' + name);
    const response = await handler(request, [name]);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control') || '', /no-store/);
    const rows = await response.json();
    assert.equal(rows.length, count);
    assert.equal(fingerprint(rows), hash);
  }
  const write = new Request('https://preview.example.invalid/api/v1/contact', { method: 'POST' });
  assert.equal((await handler(write, ['contact'])).status, 503);
});
