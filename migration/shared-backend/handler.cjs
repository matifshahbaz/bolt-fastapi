'use strict';
const { ApiError } = require('./security.cjs');
const v = require('./validation.cjs');
const { createAuthService, createContactService } = require('./auth.cjs');
const { createAuthLimiter } = require('./limits.cjs');
const { createLmsService } = require('./lms.cjs');
const { createPaymentService } = require('./payments.cjs');
const { createAdminService } = require('./admin.cjs');
const { createCloudflareService } = require('./cloudflare.cjs');

const json = (value, status = 200) => Response.json(value, {
  status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});

async function requestBody(request, maxBytes = 16384) {
  const length = request.headers.get('content-length');
  if (length && (!/^\d+$/.test(length) || Number(length) > maxBytes)) throw new ApiError(413, 'Request is too large');
  if (!request.body) return {};
  const type = request.headers.get('content-type') || '';
  if (!/^application\/json(?:\s*;|$)/i.test(type)) throw new ApiError(415, 'JSON request body required');
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new ApiError(413, 'Request is too large');
    }
    chunks.push(Buffer.from(value));
  }
  if (!size) return {};
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    return v.object(value);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'Invalid JSON');
  }
}

function parseId(value) {
  if (typeof value !== 'string' || !/^[1-9][0-9]{0,15}$/.test(value)) throw new ApiError(422, 'ID is invalid');
  return v.wholeNumber(Number(value), 'ID', 1, Number.MAX_SAFE_INTEGER);
}
function parseIndex(value) {
  if (typeof value !== 'string' || !/^(0|[1-9][0-9]{0,4})$/.test(value)) throw new ApiError(422, 'Lesson index is invalid');
  return v.wholeNumber(Number(value), 'Lesson index', 0, 10000);
}

function createHandler({ store, key, env = {}, content, catalogs, mailer = null, now = () => new Date(), fetcher = fetch }) {
  const limiter = createAuthLimiter({ store, key, now });
  const adminEmails = String(env.SHAMA_ADMIN_EMAILS_RAW || '').split(',').map(s => s.trim()).filter(Boolean);
  const auth = createAuthService({ store, key, adminEmails, mailer, limiter, now });
  const contact = createContactService({ store, now });
  const lms = createLmsService({ store, content, now });
  const payments = createPaymentService({ store, lms, env, mailer, now });
  const admin = createAdminService({ store, lms, mailer, now });
  const cloudflare = createCloudflareService({ env, defaults: content, fetcher, now });
  const current = (req, privileged = false) => auth.currentUser(req.headers.get('authorization'), privileged);
  // Older Shama pages call api.shama.pk from the main domain. Only those
  // exact origins may read cross-origin responses or perform a preflight.
  const allowedOrigins = new Set(['https://shama.pk', 'https://www.shama.pk']);
  function corsHeaders(request) {
    const origin = request.headers.get('origin');
    return origin && allowedOrigins.has(origin) ? origin : null;
  }
  function withCors(request, response) {
    const origin = corsHeaders(request);
    if (!origin) return response;
    const headers = new Headers(response.headers);
    headers.set('Access-Control-Allow-Origin', origin);
    const vary = headers.get('Vary');
    headers.set('Vary', vary ? vary + ', Origin' : 'Origin');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }
  function preflight(request) {
    const origin = corsHeaders(request);
    const method = (request.headers.get('access-control-request-method') || '').toUpperCase();
    const requested = (request.headers.get('access-control-request-headers') || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
    if (!origin || !['GET', 'POST', 'PATCH', 'DELETE'].includes(method) ||
        requested.some(header => !['authorization', 'content-type'].includes(header))) {
      return json({ detail: 'Origin or request method is not allowed' }, 403);
    }
    return new Response(null, { status: 204, headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Max-Age': '600',
      'Cache-Control': 'no-store',
      'Vary': 'Origin, Access-Control-Request-Method, Access-Control-Request-Headers',
    } });
  }

  async function run(request, path) {
    const method = request.method.toUpperCase();
    if (!Array.isArray(path) || !path.length || path.length > 12 ||
        path.some(p => typeof p !== 'string' || !p.length || p.length > 255)) throw new ApiError(404, 'Not found');
    const [a, b, c, d, e, f, g, h, i] = path;
    if (env.SHAMA_READONLY_STAGE === 'true' && method !== 'GET') {
      throw new ApiError(503, 'The migration test site is read-only');
    }
    if (method === 'GET' && path.length === 1 && Object.prototype.hasOwnProperty.call(catalogs, a)) return json(catalogs[a]);
    if (method === 'GET' && path.length === 1 && a === 'categories') return json(content.categories);
    if (method === 'GET' && path.length === 2 && a === 'courses' && b === 'featured') return json(content.featured_course);
    if (method === 'GET' && path.length === 1 && a === 'articles') return json(content.articles);
    if (method === 'GET' && path.length === 2 && a === 'articles') {
      const article = content.articles.find(x => String(x.id) === b);
      if (!article) throw new ApiError(404, 'Article not found');
      return json(article);
    }
    if (method === 'POST' && path.length === 1 && a === 'contact') return json(await contact.submit(await requestBody(request)));
    if (a === 'auth') {
      if (method === 'POST' && path.length === 2 && b === 'register') return json(await auth.register(await requestBody(request)));
      if (method === 'POST' && path.length === 2 && b === 'login') return json(await auth.login(await requestBody(request)));
      if (method === 'GET' && path.length === 2 && b === 'me') return json(await current(request));
      if (method === 'POST' && path.length === 3 && b === 'password-reset' && c === 'request') return json(await auth.requestReset(await requestBody(request)));
      if (method === 'POST' && path.length === 3 && b === 'password-reset' && c === 'confirm') return json(await auth.confirmReset(await requestBody(request)));
    }
    if (a === 'media' && method === 'POST' && path.length === 3 && c === 'direct-upload') {
      await current(request, true);
      if (b === 'stream') return json(await cloudflare.streamUpload(await requestBody(request)));
      if (b === 'images') return json(await cloudflare.imageUpload(await requestBody(request)));
    }
    if (a === 'lms') {
      if (method === 'GET' && path.length === 2 && b === 'payment-instructions') return json(payments.instructions());
      if (method === 'GET' && path.length === 3 && b === 'me' && c === 'dashboard') return json(await lms.dashboard(await current(request)));
      if (b === 'admin') {
        const reviewer = await current(request, true);
        if (method === 'GET' && path.length === 3 && c === 'payment-submissions') {
          return json(await payments.list(new URL(request.url).searchParams.get('status')));
        }
        if (path.length === 5 && c === 'payment-submissions') {
          const id = parseId(d);
          if (method === 'GET' && e === 'proof') {
            const proof = await payments.proof(id);
            if (!/^[a-zA-Z0-9._-]+$/.test(proof.filename)) throw new ApiError(500, 'Invalid proof filename');
            return new Response(proof.data, {
              status: 200,
              headers: { 'Content-Type': proof.contentType, 'Content-Disposition': 'inline; filename="' + proof.filename + '"',
                'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
            });
          }
          if (method === 'POST' && (e === 'approve' || e === 'reject')) {
            return json(await payments.review(reviewer, id, await requestBody(request), e === 'approve' ? 'approved' : 'rejected'));
          }
        }
        if (method === 'GET' && path.length === 3 && c === 'students') {
          const search = new URL(request.url).searchParams;
          return json(await admin.listStudents(search.get('course_id'), search.get('search')));
        }
        if (method === 'POST' && path.length === 3 && c === 'enrollments') return json(await admin.grant(await requestBody(request)));
        if (path.length === 7 && c === 'students' && e === 'courses' && g === 'enrollment') {
          if (method === 'PATCH') return json(await admin.changeStatus(parseId(d), f, await requestBody(request)));
          if (method === 'DELETE') return json(await admin.remove(parseId(d), f));
        }
      }
      if (b === 'courses' && c) {
        const user = await current(request);
        if (path.length === 4 && method === 'POST' && d === 'purchase') throw new ApiError(409, 'Online checkout is temporarily unavailable. Submit manual payment proof instead.');
        if (path.length === 4 && method === 'POST' && d === 'payment-submissions') return json(await payments.submit(user, c, await requestBody(request, 6100000)));
        if (path.length === 4 && method === 'GET' && d === 'payment-submission') return json(await payments.latest(user, c));
        if (path.length === 4 && method === 'POST' && d === 'refund') return json(await lms.refund(user, c));
        if (path.length === 4 && method === 'GET' && d === 'progress') return json(await lms.progress(user, c));
        if (path.length >= 7 && d === 'modules' && f === 'lessons') {
          const index = parseIndex(g);
          if (path.length === 7 && method === 'POST') return json(await lms.recordProgress(user, c, e, index, (await requestBody(request)).completed));
          if (path.length === 8 && method === 'GET' && h === 'playback') {
            await lms.lessonAccess(user, c, e, index);
            return json(cloudflare.playback(c, e, index));
          }
          if (path.length === 8 && method === 'POST' && h === 'watch') {
            const body = await requestBody(request);
            if (typeof body.watched_percent !== 'number' || !Number.isFinite(body.watched_percent) || body.watched_percent < 0 || body.watched_percent > 100) {
              throw new ApiError(422, 'Watch percentage is invalid');
            }
            await lms.lessonAccess(user, c, e, index);
            const existing = (await store.query(
              'SELECT completed FROM shama_lesson_progress WHERE user_id = ? AND course_id = ? AND module_id = ? AND lesson_index = ?',
              [user.id, c, e, index],
            ))[0];
            const complete = !!(existing && existing.completed) || body.watched_percent >= cloudflare.threshold();
            if (complete && !(existing && existing.completed)) await lms.recordProgress(user, c, e, index, true);
            return json({ marked_complete: complete, watched_percent: body.watched_percent });
          }
        }
      }
    }
    throw new ApiError(404, 'Not found');
  }
  return async (request, path) => {
    if (request.method.toUpperCase() === 'OPTIONS') return preflight(request);
    try { return withCors(request, await run(request, path)); }
    catch (error) {
      if (error instanceof ApiError) return withCors(request, json({ detail: error.detail }, error.status));
      // Do not leak database, credentials, data or upstream response details.
      console.error('Shama API internal error');
      return withCors(request, json({ detail: 'Internal server error' }, 500));
    }
  };
}

module.exports = { createHandler, requestBody };
