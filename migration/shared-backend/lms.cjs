'use strict';
const { ApiError, dbTime, apiTime } = require('./security.cjs');
const v = require('./validation.cjs');

const WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

function createLmsService({ store, content, now = () => new Date() }) {
  if (!store || !content || !content.courses) throw new Error('LMS service is not configured');
  function courseFor(id) {
    v.text(id, 'Course', 1, 255);
    const course = Object.prototype.hasOwnProperty.call(content.courses, id) ? content.courses[id] : null;
    if (!course) throw new ApiError(404, 'Course not found');
    return course;
  }
  function freeIds(course) {
    return new Set((course.modules || []).filter(m => !m.hidden).slice(0, 2).map(m => m.id));
  }
  function visibleLessons(course, allowed = null) {
    const output = new Map();
    for (const module of course.modules || []) {
      if (module.hidden || (allowed && !allowed.has(module.id))) continue;
      for (const [index, lesson] of (module.lessons || []).entries()) {
        if (!lesson.hidden && !lesson.coming_soon) output.set(module.id + ':' + index, lesson);
      }
    }
    return output;
  }
  function enrollment(row) {
    if (!row) return null;
    return {
      id: Number(row.id), course_id: row.course_id, status: row.status,
      price_paid: row.price_paid, enrolled_at: apiTime(row.enrolled_at),
      last_accessed_at: apiTime(row.last_accessed_at),
    };
  }
  async function getEnrollment(userId, courseId) {
    let row = (await store.query(
      'SELECT id,user_id,course_id,status,price_paid,enrolled_at,last_accessed_at FROM shama_enrollments WHERE user_id = ? AND course_id = ? LIMIT 1',
      [userId, courseId],
    ))[0] || null;
    if (row && row.status === 'active' && now().getTime() - new Date(apiTime(row.enrolled_at)).getTime() > WINDOW_MS) {
      const stamp = dbTime(now());
      await store.run('UPDATE shama_enrollments SET status = ?, last_accessed_at = ? WHERE id = ? AND status = ?', ['expired', stamp, row.id, 'active']);
      row = (await store.query(
        'SELECT id,user_id,course_id,status,price_paid,enrolled_at,last_accessed_at FROM shama_enrollments WHERE id = ? LIMIT 1', [row.id],
      ))[0] || null;
    }
    return row;
  }
  async function touch(userId, courseId) {
    await store.run('UPDATE shama_enrollments SET last_accessed_at = ? WHERE user_id = ? AND course_id = ?', [dbTime(now()), userId, courseId]);
  }
  async function progress(user, courseId) {
    const course = courseFor(courseId);
    const row = await getEnrollment(user.id, courseId);
    const enrolled = !!row && row.status === 'active';
    if (enrolled) await touch(user.id, courseId);
    const visible = visibleLessons(course, enrolled ? null : freeIds(course));
    if (!enrolled && !visible.size) throw new ApiError(403, 'Course not purchased');
    const records = await store.query(
      'SELECT module_id,lesson_index,lesson_title,completed,completed_at FROM shama_lesson_progress WHERE user_id = ? AND course_id = ? ORDER BY module_id,lesson_index',
      [user.id, courseId],
    );
    const items = records.filter(x => visible.has(x.module_id + ':' + x.lesson_index)).map(x => ({
      module_id: x.module_id, lesson_index: Number(x.lesson_index), lesson_title: x.lesson_title,
      completed: !!x.completed, completed_at: apiTime(x.completed_at),
    }));
    const completed = items.filter(x => x.completed).length;
    return {
      course_id: courseId, total_lessons: visible.size, completed_lessons: completed,
      percent_complete: visible.size ? Math.round(completed / visible.size * 1000) / 10 : 0,
      items, is_enrolled: enrolled,
    };
  }
  async function lessonAccess(user, courseId, moduleId, lessonIndex) {
    const course = courseFor(courseId);
    v.text(moduleId, 'Module', 1, 255);
    v.wholeNumber(lessonIndex, 'Lesson index', 0, 10000);
    const module = (course.modules || []).find(m => m.id === moduleId && !m.hidden);
    const lesson = module && (module.lessons || [])[lessonIndex];
    if (!module || !lesson || lesson.hidden || lesson.coming_soon) throw new ApiError(404, 'Lesson not found');
    const row = await getEnrollment(user.id, courseId);
    if ((!row || row.status !== 'active') && !freeIds(course).has(moduleId)) {
      throw new ApiError(403, 'Course not purchased');
    }
    return { course, module, lesson, enrolled: !!row && row.status === 'active' };
  }
  async function recordProgress(user, courseId, moduleId, lessonIndex, completed) {
    if (typeof completed !== 'boolean') throw new ApiError(422, 'Completion value is invalid');
    const access = await lessonAccess(user, courseId, moduleId, lessonIndex);
    const completedAt = completed ? dbTime(now()) : null;
    const params = [access.lesson.title, completed ? 1 : 0, completedAt, user.id, courseId, moduleId, lessonIndex];
    const updated = await store.run(
      'UPDATE shama_lesson_progress SET lesson_title = ?,completed = ?,completed_at = ? WHERE user_id = ? AND course_id = ? AND module_id = ? AND lesson_index = ?',
      params,
    );
    if (!updated.changes) {
      try {
        await store.run(
          'INSERT INTO shama_lesson_progress (user_id,course_id,module_id,lesson_index,lesson_title,completed,completed_at) VALUES (?,?,?,?,?,?,?)',
          [user.id, courseId, moduleId, lessonIndex, access.lesson.title, completed ? 1 : 0, completedAt],
        );
      } catch (error) {
        if (!(error.code === 'ER_DUP_ENTRY' || /UNIQUE constraint failed/i.test(error.message || ''))) throw error;
        await store.run(
          'UPDATE shama_lesson_progress SET lesson_title = ?,completed = ?,completed_at = ? WHERE user_id = ? AND course_id = ? AND module_id = ? AND lesson_index = ?',
          params,
        );
      }
    }
    await touch(user.id, courseId);
    return progress(user, courseId);
  }
  async function activateEnrollment(userId, courseId, pricePaid, tx = store) {
    courseFor(courseId);
    const stamp = dbTime(now());
    const previous = (await tx.query(
      'SELECT id FROM shama_enrollments WHERE user_id = ? AND course_id = ? LIMIT 1 FOR UPDATE',
      [userId, courseId],
    ))[0];
    if (previous) {
      await tx.run(
        'UPDATE shama_enrollments SET status = ?,price_paid = ?,enrolled_at = ?,last_accessed_at = ? WHERE id = ?',
        ['active', pricePaid, stamp, stamp, previous.id],
      );
    } else {
      await tx.run(
        'INSERT INTO shama_enrollments (user_id,course_id,status,price_paid,enrolled_at,last_accessed_at) VALUES (?,?,?,?,?,?)',
        [userId, courseId, 'active', pricePaid, stamp, stamp],
      );
    }
    return (await tx.query(
      'SELECT id,user_id,course_id,status,price_paid,enrolled_at,last_accessed_at FROM shama_enrollments WHERE user_id = ? AND course_id = ? LIMIT 1',
      [userId, courseId],
    ))[0];
  }
  async function refund(user, courseId) {
    courseFor(courseId);
    const row = await getEnrollment(user.id, courseId);
    if (!row) throw new ApiError(404, 'Enrollment not found');
    if (row.status !== 'active') throw new ApiError(400, 'Course is already refunded or expired');
    if (now().getTime() - new Date(apiTime(row.enrolled_at)).getTime() > WINDOW_MS) {
      throw new ApiError(400, 'Refund window expired');
    }
    await store.run('UPDATE shama_enrollments SET status = ?,last_accessed_at = ? WHERE id = ?', ['refunded', dbTime(now()), row.id]);
    return enrollment({ ...row, status: 'refunded', last_accessed_at: dbTime(now()) });
  }
  async function dashboard(user) {
    const rows = await store.query('SELECT course_id FROM shama_enrollments WHERE user_id = ? ORDER BY enrolled_at DESC,id DESC', [user.id]);
    const enrolledCourses = [];
    for (const r of rows) {
      const course = content.courses[r.course_id];
      if (!course) continue;
      const row = await getEnrollment(user.id, r.course_id);
      const fullVisible = visibleLessons(course);
      const items = await store.query(
        'SELECT module_id,lesson_index,lesson_title,completed,completed_at FROM shama_lesson_progress WHERE user_id = ? AND course_id = ? ORDER BY module_id,lesson_index',
        [user.id, r.course_id],
      );
      const visibleItems = items.filter(x => fullVisible.has(x.module_id + ':' + x.lesson_index)).map(x => ({
        module_id: x.module_id, lesson_index: Number(x.lesson_index), lesson_title: x.lesson_title,
        completed: !!x.completed, completed_at: apiTime(x.completed_at),
      }));
      const count = visibleItems.filter(x => x.completed).length;
      enrolledCourses.push({
        enrollment: enrollment(row),
        progress: {
          course_id: r.course_id, total_lessons: fullVisible.size, completed_lessons: count,
          percent_complete: fullVisible.size ? Math.round(count / fullVisible.size * 1000) / 10 : 0,
          items: visibleItems, is_enrolled: true,
        },
        course_title: course.title, course_subtitle: course.subtitle,
      });
    }
    return { student_name: user.full_name, student_email: user.email, enrolled_courses: enrolledCourses };
  }
  return { courseFor, freeIds, visibleLessons, enrollment, getEnrollment, progress, lessonAccess, recordProgress, activateEnrollment, refund, dashboard };
}

module.exports = { createLmsService };
