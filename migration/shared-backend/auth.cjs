'use strict';

const crypto = require('node:crypto');
const {
  ApiError, hashPassword, verifyPassword, issueAccessToken, parseAccessToken, passwordFingerprint,
  randomResetToken, hashResetToken, dbTime, apiTime,
} = require('./security.cjs');
const v = require('./validation.cjs');

const RESET_MESSAGE = 'If the email exists, a reset instruction has been prepared for that account.';
const SELECT_USER = 'SELECT id, full_name, email, password_hash, mobile_number, age, location, is_admin, created_at FROM shama_users';
const duplicate = error => error && (error.code === 'ER_DUP_ENTRY' || /UNIQUE constraint failed/i.test(error.message || ''));

function createAuthService({ store, key, adminEmails = [], mailer = null, limiter = null, now = () => new Date() }) {
  if (!store || !key || key.length < 32) throw new Error('Auth service is not configured');
  const admins = new Set(adminEmails.map(value => value.trim().toLowerCase()).filter(Boolean));
  const profile = row => ({
    id: Number(row.id),
    full_name: row.full_name,
    email: row.email,
    mobile_number: row.mobile_number || null,
    age: row.age === null || row.age === undefined ? null : Number(row.age),
    location: row.location || null,
    created_at: apiTime(row.created_at),
    is_admin: Number(row.is_admin) === 1 && admins.has(String(row.email).toLowerCase()),
  });
  const findByEmail = async email => (await store.query(SELECT_USER + ' WHERE email = ? LIMIT 1', [email]))[0] || null;
  const findById = async id => (await store.query(SELECT_USER + ' WHERE id = ? LIMIT 1', [id]))[0] || null;
  const tokenFor = row => issueAccessToken(Number(row.id), key, now().getTime(), passwordFingerprint(row.password_hash));
  const notify = async (name, ...args) => {
    if (mailer && typeof mailer[name] === 'function') {
      try { await mailer[name](...args); } catch (_error) {
        // Never expose recipient addresses, tokens, credentials or message bodies in logs.
        console.error('Shama email delivery failed');
      }
    }
  };

  async function register(body) {
    v.object(body);
    const fullName = v.text(body.full_name, 'Full name', 2, 120);
    const email = v.email(body.email);
    const password = v.password(body.password);
    // Administrative identities must be created privately by the operator.
    // Knowing an allowlisted email address must never grant admin access.
    if (admins.has(email)) throw new ApiError(403, 'This account requires administrator provisioning');
    const mobile = v.text(body.mobile_number, 'Mobile number', 7, 30, true);
    const age = v.wholeNumber(body.age, 'Age', 10, 100, true);
    const location = v.text(body.location, 'Location', 2, 120, true);
    if (await findByEmail(email)) throw new ApiError(409, 'Email already registered');
    const passwordHash = await hashPassword(password);
    let result;
    try {
      result = await store.run(
        'INSERT INTO shama_users (full_name,email,password_hash,mobile_number,age,location,created_at) VALUES (?,?,?,?,?,?,?)',
        [fullName, email, passwordHash, mobile, age, location, dbTime(now())],
      );
    } catch (error) {
      if (duplicate(error)) throw new ApiError(409, 'Email already registered');
      throw error;
    }
    const user = await findById(result.insertId);
    await notify('registration', profile(user));
    return { access_token: tokenFor(user), token_type: 'bearer', user: profile(user) };
  }

  async function login(body) {
    v.object(body);
    const email = v.email(body.email);
    const password = v.password(body.password);
    if (limiter) await limiter.check('login', email, 10, 15 * 60 * 1000);
    let user = await findByEmail(email);
    // A dummy derivation narrows the response-time difference for unknown users.
    const dummy = 'pbkdf2_sha256$600000$00000000000000000000000000000000$' + '0'.repeat(64);
    const matches = await verifyPassword(password, user ? user.password_hash : dummy);
    if (!user || !matches) throw new ApiError(401, 'Invalid email or password');
    if (/^[a-f0-9]{32}\$[a-f0-9]{64}$/i.test(user.password_hash)) {
      const upgraded = await hashPassword(password);
      const changed = await store.run('UPDATE shama_users SET password_hash = ? WHERE id = ? AND password_hash = ?', [upgraded, user.id, user.password_hash]);
      user = await findById(user.id);
      if (!user || (!changed.changes && !await verifyPassword(password, user.password_hash))) {
        throw new ApiError(401, 'Invalid email or password');
      }
    }
    if (limiter) await limiter.clear('login', email);
    return { access_token: tokenFor(user), token_type: 'bearer', user: profile(user) };
  }

  async function currentUser(authorization, requireAdmin = false) {
    if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) {
      throw new ApiError(401, 'Authentication required');
    }
    const session = parseAccessToken(authorization.slice(7).trim(), key, now().getTime());
    const row = await findById(session.userId);
    if (!row || passwordFingerprint(row.password_hash) !== session.fingerprint) throw new ApiError(401, 'Invalid or expired token');
    const user = profile(row);
    if (requireAdmin && !admins.size) throw new ApiError(503, 'Admin emails are not configured');
    if (requireAdmin && !user.is_admin) throw new ApiError(403, 'Admin access required');
    return user;
  }

  async function requestReset(body) {
    v.object(body);
    const email = v.email(body.email);
    if (limiter) await limiter.check('reset', email, 5, 60 * 60 * 1000);
    const row = await findByEmail(email);
    if (row && mailer && typeof mailer.reset === 'function') {
      const token = randomResetToken();
      const created = now();
      const expires = new Date(created.getTime() + 30 * 60 * 1000);
      await store.run(
        'INSERT INTO shama_password_reset_tokens (user_id,token_hash,expires_at,used_at,created_at) VALUES (?,?,?,?,?)',
        [row.id, hashResetToken(token), dbTime(expires), null, dbTime(created)],
      );
      await notify('reset', profile(row), token);
    }
    return { message: RESET_MESSAGE, reset_token: null };
  }

  async function confirmReset(body) {
    v.object(body);
    if (typeof body.token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(body.token)) {
      throw new ApiError(400, 'Invalid reset token');
    }
    const newPassword = v.password(body.new_password);
    const tokenHash = hashResetToken(body.token);
    const passwordHash = await hashPassword(newPassword);
    const current = now();
    await store.transaction(async tx => {
      const rows = await tx.query(
        'SELECT user_id,expires_at,used_at FROM shama_password_reset_tokens WHERE token_hash = ? FOR UPDATE',
        [tokenHash],
      );
      const reset = rows[0];
      if (!reset || reset.used_at || new Date(apiTime(reset.expires_at)) <= current) {
        throw new ApiError(400, 'Invalid or expired reset token');
      }
      const updated = await tx.run('UPDATE shama_users SET password_hash = ? WHERE id = ?', [passwordHash, reset.user_id]);
      if (!updated.changes) throw new ApiError(400, 'Invalid reset token');
      await tx.run(
        'UPDATE shama_password_reset_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL',
        [dbTime(current), reset.user_id],
      );
    });
    return { message: 'Password updated successfully' };
  }

  return { register, login, currentUser, requestReset, confirmReset, profile };
}

function createContactService({ store, now = () => new Date() }) {
  return {
    async submit(body) {
      v.object(body);
      const name = v.text(body.name, 'Name', 2, 120);
      const email = v.email(body.email);
      const message = v.text(body.message, 'Message', 10, 5000);
      const id = crypto.randomUUID();
      const received = now();
      await store.run(
        'INSERT INTO shama_contact_messages (submission_id,name,email,message,received_at) VALUES (?,?,?,?,?)',
        [id, name, email, message, dbTime(received)],
      );
      return {
        submission_id: id,
        received_at: received.toISOString(),
        message: 'آپ کا پیغام موصول ہو گیا ہے۔ ہم جلد رابطہ کریں گے۔',
      };
    },
  };
}

module.exports = { createAuthService, createContactService };
