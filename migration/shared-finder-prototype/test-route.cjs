const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, 'route.js'), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  reportDiagnostics: true,
});
assert.equal(compiled.diagnostics.length, 0);
const moduleExports = {};
const context = {
  exports: moduleExports,
  require(name) {
    if (name === 'next/server') {
      return { NextResponse: { json: (body, options = {}) => ({ body, status: options.status || 200, headers: options.headers || {} }) } };
    }
    if (name.startsWith('./data/')) return require(path.join(__dirname, name));
    throw new Error('Unexpected import: ' + name);
  },
  Map,
};
vm.runInNewContext(compiled.outputText, context);

(async () => {
  for (const [finder, count] of [
    ['course-finder', 263],
    ['university-finder', 1012],
    ['scholarship-finder', 10],
  ]) {
    const response = await moduleExports.GET({}, { params: { finder } });
    assert.equal(response.status, 200);
    assert.equal(response.body.length, count);
    assert.equal(response.headers['Cache-Control'], 'no-store');
    assert.ok(response.body.every(row => Number.isInteger(row.id)));
  }
  const universities = (await moduleExports.GET({}, { params: { finder: 'university-finder' } })).body;
  assert.ok(universities.every(row => typeof row.include_in_main_fee_filter === 'boolean'));
  for (const finder of ['auth', 'contact', '__proto__', 'toString']) {
    assert.equal((await moduleExports.GET({}, { params: { finder } })).status, 404);
  }
  console.log('Finder prototype: 3 catalogue responses and unknown routes verified.');
})().catch(error => { console.error(error); process.exitCode = 1; });
