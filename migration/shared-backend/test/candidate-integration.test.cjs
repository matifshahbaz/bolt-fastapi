'use strict';
const test = require('node:test');
const { createTestStore } = require('./sqlite-adapter.cjs');
const { exerciseCandidate } = require('../candidate-integration.cjs');

test('candidate integration uses and removes only synthetic accounts and contacts', async () => {
  const store = createTestStore();
  try { await exerciseCandidate({ store, key: Buffer.alloc(32, 7) }); }
  finally { store.close(); }
});
