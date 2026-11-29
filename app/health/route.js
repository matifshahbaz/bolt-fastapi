export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Preserve the original FastAPI liveness endpoint and response shape.
export async function GET() {
  return Response.json(
    { status: 'ok', service: 'Shama.pk API' },
    { headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } },
  );
}
