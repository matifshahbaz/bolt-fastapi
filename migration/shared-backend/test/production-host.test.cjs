'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { isLiveHost } = require('../production-host.cjs');

test('only Shama hostnames may activate production API writes', () => {
  for (const host of ['shama.pk', 'WWW.SHAMA.PK', 'api.shama.pk:443']) assert.equal(isLiveHost(host), true);
  for (const host of ['', null, 'prompt-lightcyan-jay-78.hostingersite.com', 'shama.pk.evil.example', 'shama.pk:bad']) {
    assert.equal(isLiveHost(host), false);
  }
});
