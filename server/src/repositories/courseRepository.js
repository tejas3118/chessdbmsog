export function createCourseRepository(db) {
  const list = db.prepare(`SELECT c.*, COALESCE(r.rating,0) AS rating, COALESCE(r.n,0) AS review_count,
    CASE WHEN e.user_id IS NULL THEN 0 ELSE 1 END AS enrolled, COALESCE(v.percent,0) AS percent
    FROM courses c LEFT JOIN (SELECT course_id,AVG(rating) AS rating,COUNT(*) AS n FROM course_reviews GROUP BY course_id) r ON r.course_id=c.id
    LEFT JOIN enrollments e ON e.course_id=c.id AND e.user_id=?
    LEFT JOIN v_course_completion v ON v.course_id=c.id AND v.user_id=?
    WHERE (?='' OR instr(lower(c.title),lower(?))>0 OR instr(lower(c.author),lower(?))>0)
    AND (?='' OR c.level=?) AND (?='' OR c.language=?) ORDER BY c.id`);
  const find = db.prepare('SELECT * FROM courses WHERE id=?');
  const lessons = db.prepare(`SELECT l.*,cl.position AS course_position,COALESCE(lp.completed,0) AS completed
    FROM course_lessons cl JOIN lessons l ON l.id=cl.lesson_id
    LEFT JOIN lesson_progress lp ON lp.lesson_id=l.id AND lp.user_id=?
    WHERE cl.course_id=? ORDER BY cl.position`);
  const reviews = db.prepare(`SELECT r.*,u.username FROM course_reviews r JOIN users u ON u.id=r.user_id WHERE course_id=? ORDER BY updated_at DESC`);
  const enrolled = db.prepare('SELECT 1 FROM enrollments WHERE user_id=? AND course_id=?');
  const enroll = db.prepare('INSERT OR IGNORE INTO enrollments(user_id,course_id) VALUES (?,?)');
  const belongs = db.prepare('SELECT 1 FROM course_lessons WHERE course_id=? AND lesson_id=?');
  const complete = db.prepare(`INSERT INTO lesson_progress(user_id,lesson_id,completed) VALUES (?,?,1)
    ON CONFLICT(user_id,lesson_id) DO UPDATE SET completed=1,updated_at=datetime('now')`);
  const review = db.prepare(`INSERT INTO course_reviews(user_id,course_id,rating,review) VALUES (?,?,?,?)
    ON CONFLICT(user_id,course_id) DO UPDATE SET rating=excluded.rating,review=excluded.review,updated_at=datetime('now')`);
  return {
    list(userId, q='', level='', language='') { return list.all(userId,userId,q,q,q,level,level,language,language); },
    find(id) { return find.get(id); },
    detail(id,userId) { return { ...find.get(id), enrolled: !!enrolled.get(userId,id), lessons: lessons.all(userId,id), reviews: reviews.all(id) }; },
    isEnrolled(userId,id) { return !!enrolled.get(userId,id); },
    enroll(userId,id) { return enroll.run(userId,id).changes; },
    complete(userId,id,lessonId) { if (!belongs.get(id,lessonId)) return false; complete.run(userId,lessonId); return true; },
    review(userId,id,rating,body) { review.run(userId,id,rating,body); }
  };
}

