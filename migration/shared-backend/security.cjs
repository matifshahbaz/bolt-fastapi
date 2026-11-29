'use strict';

const crypto = require('node:crypto');
const { promisify } = require('node:util');
const pbkdf2 = promisify(crypto.pbkdf2);

class ApiError extends Error {
  constructor(status, detail) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

function signingKey(env) {
  if (env.SHAMA_SECRET_KEY) {
    if (Buffer.byteLength(env.SHAMA_SECRET_KEY, 'utf8') < 32) {
      throw new Error('SHAMA_SECRET_KEY must contain at least 32 bytes');
    }
    return Buffer.from(env.SHAMA_SECRET_KEY, 'utf8');
  }
  if (!env.DB_PASSWORD || Buffer.byteLength(env.DB_PASSWORD, 'utf8') < 16) {
    throw new Error('A strong signing secret or database password is required');
  }
  // Hostinger generates the database secret. Domain separation keeps token
  // signing independent from its use as the database credential.
  return Buffer.from(crypto.hkdfSync(
    'sha256', Buffer.from(env.DB_PASSWORD, 'utf8'),
    Buffer.from('shama.pk', 'utf8'), Buffer.from('auth-token-signing-v1', 'utf8'), 32,
  ));
}

async function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = await pbkdf2(password, salt, 600000, 32, 'sha256');
  return 'pbkdf2_sha256$600000$' + salt + '$' + hash.toString('hex');
}

async function verifyPassword(password, encoded) {
  if (typeof encoded !== 'string') return false;
  let salt, expected, iterations;
  if (/^[a-f0-9]{32}\$[a-f0-9]{64}$/i.test(encoded)) {
    [salt, expected] = encoded.split('$');
    iterations = 100000; // Existing Python accounts.
  } else if (/^pbkdf2_sha256\$600000\$[a-f0-9]{32}\$[a-f0-9]{64}$/i.test(encoded)) {
    [, , salt, expected] = encoded.split('$');
    iterations = 600000;
  } else return false;
  const actual = await pbkdf2(password, salt, iterations, 32, 'sha256');
  return crypto.timingSafeEqual(actual, Buffer.from(expected, 'hex'));
}

function passwordFingerprint(passwordHash) {
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 32);
}

function issueAccessToken(userId, key, now = Date.now(), fingerprint) {
  if (typeof fingerprint !== 'string' || !/^[a-f0-9]{32}$/.test(fingerprint)) throw new Error('Token fingerprint is missing');
  const payload = Buffer.from(JSON.stringify({
    user_id: Number(userId), exp: Math.floor(now / 1000) + 72 * 60 * 60, pv: fingerprint,
  })).toString('base64url');
  const signature = crypto.createHmac('sha256', key).update(payload).digest('base64url');
  return payload + '.' + signature;
}

function parseAccessToken(token, key, now = Date.now()) {
  try {
    if (typeof token !== 'string' || token.length > 2048) throw new Error();
    const parts = token.split('.');
    if (parts.length !== 2 || !parts.every(p => /^[A-Za-z0-9_-]+$/.test(p))) throw new Error();
    const expected = crypto.createHmac('sha256', key).update(parts[0]).digest();
    const actual = Buffer.from(parts[1], 'base64url');
    if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) throw new Error();
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    if (payload.purpose !== undefined || !Number.isSafeInteger(payload.user_id) ||
        payload.user_id < 1 || !Number.isSafeInteger(payload.exp) ||
        payload.exp <= Math.floor(now / 1000) || typeof payload.pv !== 'string' ||
        !/^[a-f0-9]{32}$/.test(payload.pv)) throw new Error();
    return { userId: payload.user_id, fingerprint: payload.pv };
  } catch (_error) {
    throw new ApiError(401, 'Invalid or expired token');
  }
}

function randomResetToken() { return crypto.randomBytes(32).toString('base64url'); }
function hashResetToken(token) { return crypto.createHash('sha256').update(token).digest('hex'); }
function dbTime(date) { return date.toISOString().replace('T', ' ').replace('Z', ''); }
function apiTime(value) {
  if (!value) return null;
  const text = value instanceof Date ? value.toISOString() : String(value).replace(' ', 'T');
  const explicitZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(text);
  const date = new Date(explicitZone ? text : text + 'Z');
  if (!Number.isFinite(date.getTime())) throw new Error('Invalid database date');
  return date.toISOString();
}

module.exports = {
  ApiError, signingKey, hashPassword, verifyPassword, issueAccessToken,
  parseAccessToken, passwordFingerprint, randomResetToken, hashResetToken, dbTime, apiTime,
};
