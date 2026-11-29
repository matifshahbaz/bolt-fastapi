import entry from '../../../../../migration/shared-backend/entry-production.cjs';
import { courses, categories, articles, publishedArticles } from '@/lib/data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const publicData = { courses, categories, articles, publishedArticles };
const pathFor = params => [params.finder, ...params.rest];

export async function GET(request, { params }) {
  return entry.handle(request, pathFor(await params), publicData);
}
export async function POST(request, { params }) {
  return entry.handle(request, pathFor(await params), publicData);
}
export async function PATCH(request, { params }) {
  return entry.handle(request, pathFor(await params), publicData);
}
export async function DELETE(request, { params }) {
  return entry.handle(request, pathFor(await params), publicData);
}
export async function OPTIONS(request, { params }) {
  return entry.handle(request, pathFor(await params), publicData);
}
