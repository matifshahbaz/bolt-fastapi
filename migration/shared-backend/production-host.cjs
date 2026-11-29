'use strict';

function isLiveHost(value) {
  const host = String(value || '').toLowerCase().replace(/:\d+$/, '');
  return ['shama.pk', 'www.shama.pk', 'api.shama.pk'].includes(host);
}
module.exports = { isLiveHost };
