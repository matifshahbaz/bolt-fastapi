'use strict';
const crypto = require('node:crypto');

const keys = {
  'course-finder': 'id',
  'university-finder': 'public_id',
  'scholarship-finder': 'id',
};
const universityUpdates = new Set([
  'confidence', 'fee_amount_pkr', 'fee_basis_code', 'fee_basis_label_ur', 'fee_display_ur',
  'fee_url', 'fee_warning_ur', 'last_verified', 'publish_status', 'source_url',
]);

// Finder API records are flat public objects with primitive field values.
function canonicalRow(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Invalid finder record');
  const ordered = {};
  for (const field of Object.keys(row).sort()) {
    const value = row[field];
    if (value !== null && !['string', 'boolean', 'number'].includes(typeof value)) throw new Error('Invalid finder value');
    if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Invalid finder number');
    ordered[field] = value;
  }
  return JSON.stringify(ordered);
}

function fingerprint(rows) {
  if (!Array.isArray(rows)) throw new Error('Invalid finder dataset');
  const lines = rows.map(canonicalRow).sort();
  return crypto.createHash('sha256').update(lines.join('\n'), 'utf8').digest('hex');
}

function reconstructCatalogs(baseline, manifest) {
  if (!manifest || manifest.version !== 1 || !manifest.finders) throw new Error('Finder manifest is missing');
  const result = {};
  for (const [name, keyField] of Object.entries(keys)) {
    const source = baseline[name];
    const spec = manifest.finders[name];
    if (!Array.isArray(source) || !spec || spec.key_field !== keyField || !Array.isArray(spec.entries) ||
        spec.entries.length !== spec.count || !/^[a-f0-9]{64}$/.test(spec.node_sha256 || '')) {
      throw new Error('Invalid finder manifest');
    }
    const indexed = new Map();
    for (const row of source) {
      const key = row[keyField];
      if (key === undefined || indexed.has(key)) throw new Error('Invalid finder baseline');
      indexed.set(key, row);
    }
    const seenKeys = new Set();
    const seenIds = new Set();
    const rows = spec.entries.map(entry => {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry) ||
          Object.keys(entry).some(key => !['key', 'id', 'created_at', 'changes'].includes(key)) ||
          !Number.isSafeInteger(entry.id) || entry.id <= 0 || typeof entry.created_at !== 'string' ||
          seenKeys.has(entry.key) || seenIds.has(entry.id)) throw new Error('Invalid finder manifest entry');
      const original = indexed.get(entry.key);
      if (!original) throw new Error('Finder baseline entry not found');
      const changes = entry.changes || {};
      if (!changes || typeof changes !== 'object' || Array.isArray(changes) ||
          Object.keys(changes).some(field => name !== 'university-finder' || !universityUpdates.has(field) ||
            !Object.prototype.hasOwnProperty.call(original, field))) throw new Error('Invalid finder field override');
      const row = { ...original, id: entry.id, created_at: entry.created_at, ...changes };
      canonicalRow(row);
      seenKeys.add(entry.key);
      seenIds.add(entry.id);
      return row;
    });
    if (fingerprint(rows) !== spec.node_sha256) throw new Error('Finder data integrity check failed');
    result[name] = rows;
  }
  return result;
}

module.exports = { canonicalRow, fingerprint, reconstructCatalogs };
