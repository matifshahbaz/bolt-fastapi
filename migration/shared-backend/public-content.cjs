'use strict';
const manifest = require('./access-manifest.json');

// Consume course material already present in the public frontend repository.
// The small manifest contains only course/lesson IDs and access flags from the
// current backend; no student records or course-text snapshots are included.
function buildPublicContent(frontend) {
  if (!frontend || !Array.isArray(frontend.courses)) throw new Error('Public course data is unavailable');
  const frontCourses = new Map(frontend.courses.map(course => [course.id, course]));
  const courses = {};
  const videoMap = {};
  for (const [courseId, policies] of Object.entries(manifest)) {
    const source = frontCourses.get(courseId);
    if (!source || !Array.isArray(source.modules)) throw new Error('Course access policy does not match public data');
    const modules = [];
    const mappedVideos = {};
    for (const policy of policies) {
      const original = source.modules.find(module => module.id === policy.id);
      if (!original || !Array.isArray(original.lessons) || original.lessons.length < policy.lessons.length) {
        throw new Error('Module access policy does not match public data');
      }
      const lessons = policy.lessons.map((allowed, index) => {
        const lesson = original.lessons[index];
        if (!lesson || lesson.id !== allowed.id) throw new Error('Lesson access policy does not match public data');
        if (lesson.videoUid) mappedVideos[policy.id + ':' + index] = lesson.videoUid;
        const article = lesson.article ? {
          ...lesson.article,
          cover_image: lesson.article.coverImage || null,
        } : null;
        return {
          ...lesson,
          hidden: allowed.hidden,
          coming_soon: allowed.coming_soon,
          video_uid: lesson.videoUid || null,
          article,
        };
      });
      modules.push({ ...original, hidden: policy.hidden, lessons });
    }
    courses[courseId] = { ...source, cover_image: source.coverImage, modules };
    videoMap[courseId] = mappedVideos;
  }
  const categories = (frontend.categories || []).map(category => ({ ...category }));
  if (!categories.some(category => category.slug === 'business')) {
    const existing = categories.find(category => category.slug === 'entrepreneurship');
    if (existing) categories.push({ id: '5', name: existing.name, slug: 'business', icon: 'Building2', color: 'text-emerald-600' });
  }
  const legacyIds = new Set(['1', '2', '7']);
  const articles = [];
  const seen = new Set();
  for (const article of [...(frontend.articles || []), ...(frontend.publishedArticles || [])]) {
    if (!legacyIds.has(String(article.id)) || seen.has(String(article.id))) continue;
    seen.add(String(article.id));
    articles.push({
      ...article, cover_image: article.coverImage, published_at: article.publishedAt,
      reading_time: article.readingTime,
    });
  }
  return {
    categories, courses, articles,
    featured_course: courses['career-guidance-for-pakistani-youth'],
    stream_lesson_video_map: videoMap,
  };
}
module.exports = { buildPublicContent };
