import { NextResponse } from 'next/server';
import { gunzipSync } from 'node:zlib';
import courses from './data/courses.cjs';
import universities from './data/universities.cjs';
import scholarships from './data/scholarships.cjs';

// Read-only migration prototype. It intentionally does not implement accounts,
// checkout, contact messages, lesson progress, or the rest of Shama's API.
export const dynamic = 'force-dynamic';

const finderData = new Map([
  ['course-finder', courses],
  ['university-finder', universities],
  ['scholarship-finder', scholarships],
]);
const decodedData = new Map();

export async function GET(_request, { params }) {
  const encoded = finderData.get(params.finder);
  if (!encoded) {
    return NextResponse.json({ detail: 'Not found' }, { status: 404 });
  }
  if (!decodedData.has(params.finder)) {
    const json = gunzipSync(Buffer.from(encoded, 'base64')).toString('utf8');
    decodedData.set(params.finder, JSON.parse(json));
  }
  const records = decodedData.get(params.finder);
  return NextResponse.json(records, { headers: { 'Cache-Control': 'no-store' } });
}
