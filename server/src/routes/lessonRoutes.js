import { Router } from 'express';

export function createLessonRoutes({ db, authMiddleware }) {
  const router = Router();

  router.get('/', authMiddleware.optionalAuth, (req, res) => {
    const lessons = db.prepare('SELECT * FROM lessons ORDER BY position ASC, id ASC').all();
    const completedIds = new Set();
    if (req.user?.id) {
      const rows = db
        .prepare('SELECT lesson_id FROM lesson_progress WHERE user_id = ? AND completed = 1')
        .all(req.user.id);
      for (const r of rows) completedIds.add(r.lesson_id);
    }
    res.json({
      lessons: lessons.map((l) => ({ ...l, completed: completedIds.has(l.id) })),
    });
  });

  router.get('/:id', authMiddleware.optionalAuth, (req, res) => {
    const lesson = db.prepare('SELECT * FROM lessons WHERE id = ?').get(Number(req.params.id));
    if (!lesson) return res.status(404).json({ error: { message: 'Lesson not found' } });
    let completed = false;
    if (req.user?.id) {
      const row = db
        .prepare('SELECT completed FROM lesson_progress WHERE user_id = ? AND lesson_id = ?')
        .get(req.user.id, lesson.id);
      completed = Boolean(row?.completed);
    }
    res.json({ lesson: { ...lesson, completed } });
  });

  router.post('/:id/complete', authMiddleware.requireAuth, (req, res) => {
    const lessonId = Number(req.params.id);
    const lesson = db.prepare('SELECT id FROM lessons WHERE id = ?').get(lessonId);
    if (!lesson) return res.status(404).json({ error: { message: 'Lesson not found' } });

    db.prepare(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed, updated_at)
       VALUES (?, ?, 1, datetime('now'))
       ON CONFLICT(user_id, lesson_id) DO UPDATE SET
         completed = 1,
         updated_at = datetime('now')`
    ).run(req.user.id, lessonId);

    res.json({ ok: true, completed: true });
  });

  return router;
}
