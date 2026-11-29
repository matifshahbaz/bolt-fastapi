'use strict';
const assert = require('node:assert/strict');
const { catalogs } = require('./catalogs.cjs');
const { fingerprint } = require('./finder-catalogs.cjs');
const expected = {
  'course-finder': [263, 'e99f1495485e19e856fcc5ac26d4adcfefdaba58b16134af41b49bbb5b440f27'],
  'university-finder': [761, 'cb60f67cd1412c6b6ecbf800028a91bdce26382b1082434c70c5b4f646b8742c'],
  'scholarship-finder': [10, '3735a72c324ea88c42b945485464d747f1e87b44b8182e9e5fa1b35200b8b002'],
};
for (const [name, [count, hash]] of Object.entries(expected)) {
  assert.equal(catalogs[name].length, count, name + ' count');
  assert.equal(fingerprint(catalogs[name]), hash, name + ' fingerprint');
}
console.log('PASS: All three finder catalogs exactly match the verified VPS export.');
