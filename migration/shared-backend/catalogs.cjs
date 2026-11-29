'use strict';
const { gunzipSync } = require('node:zlib');
const unpack = encoded => JSON.parse(gunzipSync(Buffer.from(encoded, 'base64')).toString('utf8'));
const catalogs = {
  'course-finder': unpack(require('../../app/api/v1/[finder]/data/courses.cjs')),
  'university-finder': unpack(require('../../app/api/v1/[finder]/data/universities.cjs')),
  'scholarship-finder': unpack(require('../../app/api/v1/[finder]/data/scholarships.cjs')),
};
module.exports = { catalogs };
