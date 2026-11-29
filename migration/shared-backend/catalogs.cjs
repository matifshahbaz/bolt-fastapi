'use strict';
const { gunzipSync } = require('node:zlib');
const { reconstructCatalogs } = require('./finder-catalogs.cjs');
const liveManifest = require('./live-finder-manifest.json');
const unpack = encoded => JSON.parse(gunzipSync(Buffer.from(encoded, 'base64')).toString('utf8'));
const baseline = {
  'course-finder': unpack(require('../../app/api/v1/[finder]/data/courses.cjs')),
  'university-finder': unpack(require('../../app/api/v1/[finder]/data/universities.cjs')),
  'scholarship-finder': unpack(require('../../app/api/v1/[finder]/data/scholarships.cjs')),
};
const catalogs = reconstructCatalogs(baseline, liveManifest);
module.exports = { catalogs };
