CREATE TABLE courses (
 id INTEGER PRIMARY KEY, source_key TEXT NOT NULL UNIQUE, title TEXT NOT NULL,
 author TEXT NOT NULL, description TEXT NOT NULL, level TEXT NOT NULL,
 category TEXT NOT NULL, language TEXT NOT NULL, thumbnail_url TEXT NOT NULL
);
CREATE TABLE course_lessons (
 course_id INTEGER NOT NULL REFERENCES courses(id), lesson_id INTEGER NOT NULL REFERENCES lessons(id),
 position INTEGER NOT NULL CHECK(position > 0), PRIMARY KEY(course_id, lesson_id), UNIQUE(course_id, position)
);
CREATE TABLE enrollments (
 user_id INTEGER NOT NULL REFERENCES users(id), course_id INTEGER NOT NULL REFERENCES courses(id),
 enrolled_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, course_id)
);
CREATE TABLE course_reviews (
 user_id INTEGER NOT NULL REFERENCES users(id), course_id INTEGER NOT NULL REFERENCES courses(id),
 rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5), review TEXT NOT NULL DEFAULT '',
 updated_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY(user_id, course_id)
);
CREATE TRIGGER course_review_requires_enrollment BEFORE INSERT ON course_reviews
WHEN NOT EXISTS (SELECT 1 FROM enrollments WHERE user_id=NEW.user_id AND course_id=NEW.course_id)
BEGIN SELECT RAISE(ABORT, 'Course enrollment required'); END;
CREATE TRIGGER course_review_update_requires_enrollment BEFORE UPDATE ON course_reviews
WHEN NOT EXISTS (SELECT 1 FROM enrollments WHERE user_id=NEW.user_id AND course_id=NEW.course_id)
BEGIN SELECT RAISE(ABORT, 'Course enrollment required'); END;
CREATE INDEX idx_course_lessons_lesson ON course_lessons(lesson_id);
CREATE VIEW v_course_completion AS
SELECT e.user_id,e.course_id,COUNT(cl.lesson_id) AS lesson_count,
 COUNT(CASE WHEN lp.completed=1 THEN 1 END) AS completed_count,
 CASE WHEN COUNT(cl.lesson_id)=0 THEN 0 ELSE 100.0*COUNT(CASE WHEN lp.completed=1 THEN 1 END)/COUNT(cl.lesson_id) END AS percent
FROM enrollments e LEFT JOIN course_lessons cl ON cl.course_id=e.course_id
LEFT JOIN lesson_progress lp ON lp.lesson_id=cl.lesson_id AND lp.user_id=e.user_id
GROUP BY e.user_id,e.course_id;

