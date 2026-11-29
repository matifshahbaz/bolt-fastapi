import { NextResponse } from 'next/server';
import courses from './data/courses.json';
import universities from './data/universities.json';
import scholarships from './data/scholarships.json';

// Isolated read-only prototype. It does not implement the rest of the API.
export const dynamic = 'force-dynamic';
const finderData = new Map([
  ['course-finder', courses],
  ['university-finder', universities],
  ['scholarship-finder', scholarships],
]);
export async function GET(_request, { params }) {
  const records = finderData.get(params.finder);
  if (!records) return NextResponse.json({ detail: 'Not found' }, { status: 404 });
  return NextResponse.json(records, { headers: { 'Cache-Control': 'no-store' } });
}
