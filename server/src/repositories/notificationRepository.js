export function createNotificationRepository(db) {
  return {
    create({ userId, type, payload }) {
      const jsonPayload = JSON.stringify(payload || {});
      const res = db
        .prepare(
          `INSERT INTO notifications (user_id, type, payload)
           VALUES (?, ?, ?)`
        )
        .run(userId, type, jsonPayload);
      const row = db
        .prepare(`SELECT * FROM notifications WHERE id = ?`)
        .get(Number(res.lastInsertRowid));
      return { ...row, payload: JSON.parse(row.payload) };
    },

    listForUser(userId, limit = 30) {
      const rows = db
        .prepare(
          `SELECT id, user_id, type, payload, is_read, created_at
           FROM notifications
           WHERE user_id = ?
           ORDER BY created_at DESC, id DESC
           LIMIT ?`
        )
        .all(userId, Math.min(Math.max(Number(limit) || 30, 1), 100));
      return rows.map((r) => ({ ...r, payload: JSON.parse(r.payload) }));
    },

    unreadCount(userId) {
      return db
        .prepare(`SELECT COUNT(*) AS cnt FROM notifications WHERE user_id = ? AND is_read = 0`)
        .get(userId).cnt;
    },

    markRead(userId, ids = null) {
      if (Array.isArray(ids) && ids.length > 0) {
        const placeholders = ids.map(() => '?').join(',');
        db.prepare(
          `UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id IN (${placeholders})`
        ).run(userId, ...ids);
      } else {
        db.prepare(`UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0`).run(
          userId
        );
      }
      return this.unreadCount(userId);
    },
  };
}
