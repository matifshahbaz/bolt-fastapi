'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { fingerprint, reconstructCatalogs } = require('../finder-catalogs.cjs');

test('public finder manifest preserves order and rejects missing or modified source data', () => {
  const source = {
    'course-finder': [{ id: 1, title: 'Course', created_at: 'old' }],
    'university-finder': [{ id: 4, public_id: 'P1', fee_amount_pkr: 10, created_at: 'old' },
      { id: 5, public_id: 'P2', fee_amount_pkr: 20, created_at: 'old' }],
    'scholarship-finder': [{ id: 1, name: 'Scholarship', created_at: 'old' }],
  };
  const expected = {
    'course-finder': [{ id: 1, title: 'Course', created_at: 'new' }],
    'university-finder': [{ id: 10, public_id: 'P2', fee_amount_pkr: 25, created_at: 'new' }],
    'scholarship-finder': [{ id: 1, name: 'Scholarship', created_at: 'new' }],
  };
  const manifest = { version: 1, finders: {
    'course-finder': { key_field: 'id', count: 1, node_sha256: fingerprint(expected['course-finder']),
      entries: [{ key: 1, id: 1, created_at: 'new' }] },
    'university-finder': { key_field: 'public_id', count: 1, node_sha256: fingerprint(expected['university-finder']),
      entries: [{ key: 'P2', id: 10, created_at: 'new', changes: { fee_amount_pkr: 25 } }] },
    'scholarship-finder': { key_field: 'id', count: 1, node_sha256: fingerprint(expected['scholarship-finder']),
      entries: [{ key: 1, id: 1, created_at: 'new' }] },
  } };
  assert.deepEqual(reconstructCatalogs(source, manifest), expected);
  const changedSource = structuredClone(source);
  changedSource['course-finder'][0].title = 'Altered';
  assert.throws(() => reconstructCatalogs(changedSource, manifest), /integrity/);
  const missing = structuredClone(source);
  missing['university-finder'].pop();
  assert.throws(() => reconstructCatalogs(missing, manifest), /not found/);
  const illegal = structuredClone(manifest);
  illegal.finders['university-finder'].entries[0].changes = { university_name: 'Unexpected' };
  assert.throws(() => reconstructCatalogs(source, illegal), /override/);
  const duplicate = structuredClone(manifest);
  duplicate.finders['course-finder'].entries.push({ ...duplicate.finders['course-finder'].entries[0] });
  duplicate.finders['course-finder'].count = 2;
  assert.throws(() => reconstructCatalogs(source, duplicate), /entry/);
});
