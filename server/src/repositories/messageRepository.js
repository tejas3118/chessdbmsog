export function createMessageRepository(db) {
  return {
    create({ senderId, recipientId, body }) {
      const res = db
        .prepare(
          `INSERT INTO messages (sender_id, recipient_id, body)
           VALUES (?, ?, ?)`
        )
        .run(senderId, recipientId, body);
      return db
        .prepare(
          `SELECT m.*, su.username AS sender_username, ru.username AS recipient_username
           FROM messages m
           JOIN users su ON su.id = m.sender_id
           JOIN users ru ON ru.id = m.recipient_id
           WHERE m.id = ?`
        )
        .get(Number(res.lastInsertRowid));
    },

    listConversation({ userId, otherUserId, limit = 50, beforeId = null }) {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
      const beforeClause = beforeId ? `AND m.id < ?` : '';
      const params = beforeId
        ? [userId, otherUserId, otherUserId, userId, Number(beforeId), safeLimit]
        : [userId, otherUserId, otherUserId, userId, safeLimit];

      const rows = db
        .prepare(
          `SELECT m.*, su.username AS sender_username, ru.username AS recipient_username
           FROM messages m
           JOIN users su ON su.id = m.sender_id
           JOIN users ru ON ru.id = m.recipient_id
           WHERE ((m.sender_id = ? AND m.recipient_id = ?)
               OR (m.sender_id = ? AND m.recipient_id = ?))
             ${beforeClause}
           ORDER BY m.id DESC
           LIMIT ?`
        )
        .all(...params);

      return rows.reverse();
    },

    markConversationRead({ userId, senderId }) {
      db.prepare(
        `UPDATE messages
         SET read_at = datetime('now')
         WHERE recipient_id = ? AND sender_id = ? AND read_at IS NULL`
      ).run(userId, senderId);
    },
  };
}
