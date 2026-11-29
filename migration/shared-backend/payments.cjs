'use strict';
const crypto = require('node:crypto');
const { ApiError, dbTime, apiTime } = require('./security.cjs');
const v = require('./validation.cjs');

const SELECT_PAYMENT = `SELECT p.id,p.user_id,u.full_name AS user_name,u.email AS user_email,
  p.course_id,p.payment_method,p.amount,p.sender_account,p.transaction_reference,
  p.proof_filename,p.proof_content_type,p.status,p.review_note,p.submitted_at,p.reviewed_at
  FROM shama_payment_submissions p JOIN shama_users u ON u.id = p.user_id`;

function paymentRecord(row) {
  if (!row) return null;
  return {
    id: Number(row.id), user_id: Number(row.user_id), user_name: row.user_name,
    user_email: row.user_email, course_id: row.course_id, payment_method: row.payment_method,
    amount: row.amount, sender_account: row.sender_account || null,
    transaction_reference: row.transaction_reference || null, proof_filename: row.proof_filename,
    proof_content_type: row.proof_content_type, status: row.status,
    review_note: row.review_note || null, submitted_at: apiTime(row.submitted_at),
    reviewed_at: apiTime(row.reviewed_at),
  };
}

function decodeProof(value) {
  if (typeof value !== 'string' || value.length > 6000000) throw new ApiError(422, 'Payment proof is invalid');
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) throw new ApiError(422, 'Payment proof must be a JPEG, PNG, or WebP image');
  const content = Buffer.from(match[2], 'base64');
  if (!content.length || content.length > 4 * 1024 * 1024 || content.toString('base64') !== match[2]) {
    throw new ApiError(422, 'Payment proof must be a valid image no larger than 4 MB');
  }
  const mime = match[1];
  const valid = (mime === 'image/png' && content.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) ||
    (mime === 'image/jpeg' && content.length >= 3 && content[0] === 255 && content[1] === 216 && content[2] === 255) ||
    (mime === 'image/webp' && content.length >= 12 && content.subarray(0, 4).toString('ascii') === 'RIFF' && content.subarray(8, 12).toString('ascii') === 'WEBP');
  if (!valid) throw new ApiError(422, 'Payment proof image is invalid');
  return { content, mime, extension: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[mime] };
}

function createPaymentService({ store, lms, env = {}, mailer = null, now = () => new Date() }) {
  const notify = async (name, ...args) => {
    if (mailer && typeof mailer[name] === 'function') {
      try { await mailer[name](...args); } catch (_error) { console.error('Shama email delivery failed'); }
    }
  };
  function instructions() {
    let imported = {};
    if (env.SHAMA_PAYMENT_INSTRUCTIONS_JSON) {
      try {
        imported = JSON.parse(env.SHAMA_PAYMENT_INSTRUCTIONS_JSON);
        if (!imported || typeof imported !== 'object' || Array.isArray(imported)) throw new Error();
      } catch (_error) {
        throw new ApiError(503, 'Payment instructions are not configured');
      }
    }
    const value = (variable, field) => env[variable] !== undefined
      ? env[variable]
      : Object.prototype.hasOwnProperty.call(imported, field) ? imported[field] : undefined;
    const config = {
      jazzcash_number: value('SHAMA_JAZZCASH_NUMBER', 'jazzcash_number'),
      bank_name: value('SHAMA_BANK_NAME', 'bank_name'),
      bank_account_title: value('SHAMA_BANK_ACCOUNT_TITLE', 'bank_account_title'),
      bank_account_number: value('SHAMA_BANK_ACCOUNT_NUMBER', 'bank_account_number'),
      bank_iban: value('SHAMA_BANK_IBAN', 'bank_iban'),
      bank_branch: value('SHAMA_BANK_BRANCH', 'bank_branch'),
    };
    if (Object.values(config).some(value => typeof value !== 'string' || !value.trim())) {
      throw new ApiError(503, 'Payment instructions are not configured');
    }
    return config;
  }
  async function submit(user, courseId, body) {
    v.object(body);
    const course = lms.courseFor(courseId);
    if (!['jazzcash', 'bank_transfer'].includes(body.payment_method)) throw new ApiError(422, 'Payment method is invalid');
    v.text(body.proof_filename, 'Proof filename', 1, 255);
    const sender = v.text(body.sender_account, 'Sender account', 0, 120, true);
    const reference = v.text(body.transaction_reference, 'Transaction reference', 0, 120, true);
    const proof = decodeProof(body.proof_data_url);
    const filename = 'payment-' + crypto.randomUUID() + '.' + proof.extension;
    const stamp = dbTime(now());
    const result = await store.transaction(async tx => {
      const lockedUser = await tx.query('SELECT id FROM shama_users WHERE id = ? FOR UPDATE', [user.id]);
      if (!lockedUser.length) throw new ApiError(401, 'User not found');
      const enrollments = await tx.query(
        'SELECT id,status,enrolled_at FROM shama_enrollments WHERE user_id = ? AND course_id = ? FOR UPDATE',
        [user.id, courseId],
      );
      const enrolled = enrollments[0];
      if (enrolled && enrolled.status === 'active' && now().getTime() - new Date(apiTime(enrolled.enrolled_at)).getTime() <= 30 * 86400000) {
        throw new ApiError(409, 'Course access is already active');
      }
      const previous = await tx.query(
        'SELECT status FROM shama_payment_submissions WHERE user_id = ? AND course_id = ? ORDER BY submitted_at DESC,id DESC LIMIT 1 FOR UPDATE',
        [user.id, courseId],
      );
      if (previous[0] && previous[0].status === 'pending') throw new ApiError(409, 'A payment proof is already pending review');
      if (previous[0] && previous[0].status === 'approved') throw new ApiError(409, 'Payment has already been approved');
      const inserted = await tx.run(
        'INSERT INTO shama_payment_submissions (user_id,course_id,payment_method,amount,sender_account,transaction_reference,proof_filename,proof_content_type,proof_data,status,submitted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
        [user.id, courseId, body.payment_method, course.price, sender, reference, filename, proof.mime, proof.content, 'pending', stamp],
      );
      const row = (await tx.query(SELECT_PAYMENT + ' WHERE p.id = ?', [inserted.insertId]))[0];
      return paymentRecord(row);
    });
    await notify('paymentReceived', user, course);
    await notify('paymentAlert', user, course);
    return result;
  }
  async function latest(user, courseId) {
    lms.courseFor(courseId);
    const row = (await store.query(
      SELECT_PAYMENT + ' WHERE p.user_id = ? AND p.course_id = ? ORDER BY p.submitted_at DESC,p.id DESC LIMIT 1',
      [user.id, courseId],
    ))[0];
    return paymentRecord(row);
  }
  async function list(status) {
    if (status && !['pending', 'approved', 'rejected'].includes(status)) throw new ApiError(422, 'Invalid payment status');
    const rows = status
      ? await store.query(SELECT_PAYMENT + ' WHERE p.status = ? ORDER BY p.submitted_at DESC,p.id DESC', [status])
      : await store.query(SELECT_PAYMENT + ' ORDER BY p.submitted_at DESC,p.id DESC');
    return rows.map(paymentRecord);
  }
  async function proof(id) {
    v.wholeNumber(id, 'Payment ID', 1, Number.MAX_SAFE_INTEGER);
    const row = (await store.query('SELECT proof_filename,proof_content_type,proof_data FROM shama_payment_submissions WHERE id = ?', [id]))[0];
    if (!row) throw new ApiError(404, 'Payment submission not found');
    return { filename: row.proof_filename, contentType: row.proof_content_type, data: Buffer.from(row.proof_data) };
  }
  async function review(reviewer, id, body, action) {
    v.wholeNumber(id, 'Payment ID', 1, Number.MAX_SAFE_INTEGER);
    v.object(body);
    const note = v.text(body.review_note, 'Review note', 0, 1000, true);
    if (!['approved', 'rejected'].includes(action)) throw new Error('Invalid review action');
    const reviewed = await store.transaction(async tx => {
      const current = (await tx.query(SELECT_PAYMENT + ' WHERE p.id = ? FOR UPDATE', [id]))[0];
      if (!current) throw new ApiError(404, 'Payment submission not found');
      if (current.status !== 'pending') throw new ApiError(409, 'Payment submission has already been reviewed');
      lms.courseFor(current.course_id);
      if (action === 'approved') await lms.activateEnrollment(current.user_id, current.course_id, current.amount, tx);
      const changed = await tx.run(
        'UPDATE shama_payment_submissions SET status = ?,review_note = ?,reviewed_by = ?,reviewed_at = ? WHERE id = ? AND status = ?',
        [action, note, reviewer.id, dbTime(now()), id, 'pending'],
      );
      if (changed.changes !== 1) throw new ApiError(409, 'Payment submission has already been reviewed');
      return paymentRecord((await tx.query(SELECT_PAYMENT + ' WHERE p.id = ?', [id]))[0]);
    });
    const course = lms.courseFor(reviewed.course_id);
    await notify(action === 'approved' ? 'paymentApproved' : 'paymentRejected', reviewed, course);
    return reviewed;
  }
  return { instructions, submit, latest, list, proof, review };
}

module.exports = { createPaymentService, decodeProof };
