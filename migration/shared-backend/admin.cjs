'use strict';
const { ApiError, dbTime, apiTime } = require('./security.cjs');
const v = require('./validation.cjs');

function createAdminService({ store, lms, mailer = null, now = () => new Date() }) {
  async function listStudents(courseId, search = null) {
    lms.courseFor(courseId);
    const term = v.text(search, 'Search', 0, 120, true);
    let sql = `SELECT u.id AS user_id,u.full_name,u.email,u.mobile_number,u.age,u.location,u.created_at AS registered_at,
      e.id AS enrollment_id,e.course_id,e.status,e.price_paid,e.enrolled_at,e.last_accessed_at,
      (SELECT COUNT(*) FROM shama_lesson_progress p WHERE p.user_id = u.id AND p.course_id = ? AND p.completed = 1) AS completed_lessons
      FROM shama_users u LEFT JOIN shama_enrollments e ON e.user_id = u.id AND e.course_id = ?`;
    const params = [courseId, courseId];
    if (term) {
      sql += ' WHERE (u.full_name LIKE ? OR u.email LIKE ? OR u.mobile_number LIKE ? OR u.location LIKE ?)';
      const like = '%' + term + '%';
      params.push(like, like, like, like);
    }
    sql += ' ORDER BY u.created_at DESC,u.id DESC';
    const rows = await store.query(sql, params);
    return rows.map(row => ({
      user_id: Number(row.user_id), full_name: row.full_name, email: row.email,
      mobile_number: row.mobile_number || null,
      age: row.age === null || row.age === undefined ? null : Number(row.age),
      location: row.location || null, registered_at: apiTime(row.registered_at),
      enrollment: row.enrollment_id ? lms.enrollment({ ...row, id: row.enrollment_id }) : null,
      completed_lessons: Number(row.completed_lessons),
    }));
  }
  async function grant(body) {
    v.object(body);
    const course = lms.courseFor(body.course_id);
    const email = v.email(body.email);
    const price = v.text(body.price_paid, 'Price paid', 0, 50, true) || course.price;
    const user = (await store.query('SELECT id,full_name,email FROM shama_users WHERE email = ? LIMIT 1', [email]))[0];
    if (!user) throw new ApiError(404, 'User account not found');
    const row = await store.transaction(tx => lms.activateEnrollment(user.id, body.course_id, price, tx));
    if (mailer && typeof mailer.accessGranted === 'function') {
      try { await mailer.accessGranted(user, course); } catch (_error) { console.error('Shama email delivery failed'); }
    }
    return lms.enrollment(row);
  }
  async function changeStatus(userId, courseId, body) {
    v.wholeNumber(userId, 'User ID', 1, Number.MAX_SAFE_INTEGER);
    v.object(body);
    lms.courseFor(courseId);
    if (!['active', 'inactive', 'expired', 'refunded'].includes(body.status)) throw new ApiError(422, 'Enrollment status is invalid');
    const row = await lms.getEnrollment(userId, courseId);
    if (!row) throw new ApiError(404, 'Enrollment not found');
    if (body.status === 'active') {
      return lms.enrollment(await store.transaction(tx => lms.activateEnrollment(userId, courseId, row.price_paid, tx)));
    }
    const stamp = dbTime(now());
    await store.run('UPDATE shama_enrollments SET status = ?,last_accessed_at = ? WHERE id = ?', [body.status, stamp, row.id]);
    return lms.enrollment({ ...row, status: body.status, last_accessed_at: stamp });
  }
  async function remove(userId, courseId) {
    v.wholeNumber(userId, 'User ID', 1, Number.MAX_SAFE_INTEGER);
    lms.courseFor(courseId);
    await store.transaction(async tx => {
      const rows = await tx.query('SELECT id FROM shama_enrollments WHERE user_id = ? AND course_id = ? FOR UPDATE', [userId, courseId]);
      if (!rows.length) throw new ApiError(404, 'Enrollment not found');
      await tx.run('DELETE FROM shama_lesson_progress WHERE user_id = ? AND course_id = ?', [userId, courseId]);
      await tx.run('DELETE FROM shama_enrollments WHERE id = ?', [rows[0].id]);
    });
    return { message: 'Enrollment and course progress removed' };
  }
  return { listStudents, grant, changeStatus, remove };
}

module.exports = { createAdminService };
