'use strict';
// Staging build only: record public package metadata needed to reproduce npm ci.
const fs = require('node:fs');
const original = JSON.parse(fs.readFileSync('migration/shared-backend/original-lock.json', 'utf8'));
const updated = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
const entries = {};
for (const [name, value] of Object.entries(updated.packages || {})) {
  if (JSON.stringify(value) !== JSON.stringify((original.packages || {})[name])) entries[name] = value;
}
for (const value of Object.values(entries)) {
  if (typeof value.resolved === 'string' && value.resolved.startsWith('http')) {
    const url = new URL(value.resolved);
    if (url.username || url.password) throw new Error('Unexpected authenticated URL in lockfile');
  }
}
const removed = Object.keys(original.packages || {}).filter(name => !(name in (updated.packages || {})));
const encoded = Buffer.from(JSON.stringify({ lockfileVersion: updated.lockfileVersion, entries, removed })).toString('base64');
console.log('SHAMA_LOCK_DIFF_BEGIN ' + encoded.length);
for (let i = 0; i < encoded.length; i += 2000) console.log('SHAMA_LOCK_DIFF_PART ' + encoded.slice(i, i + 2000));
console.log('SHAMA_LOCK_DIFF_END');
