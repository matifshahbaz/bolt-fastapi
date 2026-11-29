'use strict';

// Exercise only a local, read-only server from the Hostinger staging build.
const assert = require('node:assert/strict');
const net = require('node:net');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');

async function unusedPort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

async function main() {
  if (process.env.DB_NAME !== 'u688088803_shamatest') throw new Error('Not the isolated staging database');
  const port = await unusedPort();
  const child = spawn(process.execPath, ['.next/standalone/server.js'], {
    env: { ...process.env, HOSTNAME: '127.0.0.1', PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const notes = [];
  const record = chunk => {
    for (const line of chunk.toString('utf8').split('\n')) {
      if (/next\.js|ready|starting|standalone|local:|network:|eaddr|eacces|error/i.test(line)) notes.push(line.slice(0, 300));
    }
    if (notes.length > 10) notes.splice(0, notes.length - 10);
  };
  child.stdout.on('data', record);
  child.stderr.on('data', record);
  const base = 'http://127.0.0.1:' + port;
  async function get(path, options = {}) {
    return fetch(base + path, { ...options, signal: AbortSignal.timeout(10000), redirect: 'manual' });
  }
  try {
    let ready = false;
    let lastFailure = 'unknown';
    for (let attempt = 0; attempt < 40; attempt++) {
      if (child.exitCode !== null) throw new Error('Test server exited before starting');
      try { await get('/'); ready = true; break; } catch (error) { lastFailure = error.cause?.code || error.name; await delay(500); }
    }
    if (!ready) throw new Error('Test server did not start (' + lastFailure + '): ' + notes.join(' | '));
    for (const [name, count] of [['course-finder', 263], ['university-finder', 1012], ['scholarship-finder', 10]]) {
      const response = await get('/api/v1/' + name);
      assert.equal(response.status, 200, name + ' API status');
      const items = await response.json();
      assert.equal(items.length, count, name + ' test record count');
      assert.match(response.headers.get('cache-control') || '', /no-store/i);
    }
    const course = await get('/api/v1/courses/featured');
    assert.equal(course.status, 200, 'Nested API status');
    assert.ok((await course.json()).id, 'Featured course');
    assert.equal((await get('/api/v1/auth/me')).status, 401);
    assert.equal((await get('/api/v1/contact', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 503);
    for (const path of ['/', '/tools/scholarship-finder', '/article/systems-limited-50-year-journey']) {
      const response = await get(path);
      assert.equal(response.status, 200, path + ' page status');
      assert.match(response.headers.get('content-type') || '', /text\/html/i);
      assert.match(await response.text(), /<html/i);
    }
    console.log('PASS: Local staging HTTP smoke checks for pages, finder APIs, protected access and read-only mode.');
  } finally {
    child.kill('SIGTERM');
    if (child.exitCode === null) await Promise.race([new Promise(resolve => child.once('exit', resolve)), delay(3000)]);
    if (child.exitCode === null) child.kill('SIGKILL');
  }
}

main().catch(error => {
  console.error('STAGING HTTP CHECK FAILED:', error.message);
  process.exitCode = 1;
});
