'use strict';
const crypto = require('node:crypto');
const { ApiError } = require('./security.cjs');
const v = require('./validation.cjs');

function createCloudflareService({ env = {}, defaults = {}, fetcher = fetch, now = () => new Date() }) {
  function customerHost() {
    const name = env.SHAMA_CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN || defaults.stream_customer_subdomain;
    if (typeof name !== 'string' || !/^[a-z0-9-]+$/i.test(name)) {
      throw new ApiError(503, 'Cloudflare Stream is not configured');
    }
    return 'https://' + name + '.cloudflarestream.com';
  }
  function videoMap() {
    if (!env.SHAMA_CLOUDFLARE_STREAM_LESSON_VIDEO_MAP_RAW) return defaults.stream_lesson_video_map || {};
    try {
      const parsed = JSON.parse(env.SHAMA_CLOUDFLARE_STREAM_LESSON_VIDEO_MAP_RAW);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
      return parsed;
    } catch (_error) { throw new ApiError(503, 'Cloudflare Stream mapping is not configured'); }
  }
  function ttl() {
    const value = Number(env.SHAMA_CLOUDFLARE_STREAM_TOKEN_TTL_SECONDS || 900);
    if (!Number.isInteger(value) || value < 60 || value > 86400) throw new ApiError(503, 'Cloudflare Stream token settings are invalid');
    return value;
  }
  function threshold() {
    const value = Number(env.SHAMA_CLOUDFLARE_STREAM_WATCH_COMPLETION_THRESHOLD || 50);
    if (!Number.isFinite(value) || value < 0 || value > 100) throw new ApiError(503, 'Watch threshold is invalid');
    return value;
  }
  function signedToken(videoUid, issued, expires) {
    const keyId = env.SHAMA_CLOUDFLARE_STREAM_SIGNING_KEY_ID;
    const secret = env.SHAMA_CLOUDFLARE_STREAM_SIGNING_KEY_SECRET;
    if (!keyId || !secret || !/^[a-z0-9_-]+$/i.test(keyId)) throw new ApiError(503, 'Cloudflare Stream signing is not configured');
    try {
      const pem = secret.includes('-----BEGIN ') ? secret : Buffer.from(secret, 'base64').toString('utf8');
      const key = crypto.createPrivateKey(pem);
      if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength || 0) < 2048) throw new Error();
      const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
      const header = encode({ alg: 'RS256', kid: keyId, typ: 'JWT' });
      const payload = encode({ sub: videoUid, kid: keyId, nbf: Math.floor(issued / 1000), exp: Math.floor(expires / 1000) });
      const data = header + '.' + payload;
      const signature = crypto.sign('RSA-SHA256', Buffer.from(data), key).toString('base64url');
      return data + '.' + signature;
    } catch (_error) { throw new ApiError(503, 'Cloudflare Stream signing is not configured'); }
  }
  function playback(courseId, moduleId, lessonIndex) {
    const map = videoMap();
    const courseMap = Object.prototype.hasOwnProperty.call(map, courseId) ? map[courseId] : null;
    const uid = courseMap && Object.prototype.hasOwnProperty.call(courseMap, moduleId + ':' + lessonIndex)
      ? courseMap[moduleId + ':' + lessonIndex] : null;
    if (typeof uid !== 'string' || !/^[a-z0-9_-]{1,128}$/i.test(uid)) throw new ApiError(404, 'Lesson video is not configured');
    const issued = now().getTime();
    const expires = issued + ttl() * 1000;
    const signed = String(env.SHAMA_CLOUDFLARE_STREAM_REQUIRE_SIGNED_URLS || 'false').toLowerCase() === 'true';
    const reference = signed ? signedToken(uid, issued, expires) : uid;
    const base = customerHost() + '/' + reference;
    return {
      video_uid: uid, iframe_url: base + '/iframe', hls_url: base + '/manifest/video.m3u8',
      dash_url: base + '/manifest/video.mpd', thumbnail_url: base + '/thumbnails/thumbnail.jpg',
      expires_at: new Date(expires).toISOString(), completion_threshold_percent: threshold(),
    };
  }
  async function cloudflarePost(path, payload) {
    const account = env.SHAMA_CLOUDFLARE_ACCOUNT_ID;
    const token = env.SHAMA_CLOUDFLARE_API_TOKEN;
    if (!account || !token || !/^[a-z0-9_-]+$/i.test(account)) throw new ApiError(503, 'Cloudflare API is not configured');
    try {
      const response = await fetcher('https://api.cloudflare.com/client/v4/accounts/' + account + path, {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error();
      const body = await response.json();
      if (!body.success || !body.result || typeof body.result !== 'object') throw new Error();
      return body.result;
    } catch (_error) { throw new ApiError(502, 'Cloudflare request failed'); }
  }
  async function streamUpload(body) {
    v.object(body);
    const duration = v.wholeNumber(body.max_duration_seconds, 'Duration', 30, 14400, true);
    if (body.require_signed_urls !== undefined && typeof body.require_signed_urls !== 'boolean') throw new ApiError(422, 'Signed URL setting is invalid');
    const payload = { requireSignedURLs: body.require_signed_urls !== false };
    if (duration !== null) payload.maxDurationSeconds = duration;
    const result = await cloudflarePost('/stream/direct_upload', payload);
    if (typeof result.uid !== 'string' || typeof result.uploadURL !== 'string') throw new ApiError(502, 'Cloudflare response was invalid');
    return { uid: result.uid, upload_url: result.uploadURL };
  }
  async function imageUpload(body) {
    v.object(body);
    if (body.require_signed_urls !== undefined && typeof body.require_signed_urls !== 'boolean') throw new ApiError(422, 'Signed URL setting is invalid');
    const result = await cloudflarePost('/images/v2/direct_upload', { requireSignedURLs: body.require_signed_urls === true });
    if (typeof result.id !== 'string' || typeof result.uploadURL !== 'string') throw new ApiError(502, 'Cloudflare response was invalid');
    return { image_id: result.id, upload_url: result.uploadURL };
  }
  return { playback, threshold, streamUpload, imageUpload };
}

module.exports = { createCloudflareService };
