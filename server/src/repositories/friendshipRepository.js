export function createFriendshipRepository(db) {
  return {
    findPair(userA, userB) {
      const lo = Math.min(userA, userB);
      const hi = Math.max(userA, userB);
      return db
        .prepare(
          `SELECT * FROM friendships
           WHERE MIN(requester_id, addressee_id) = ?
             AND MAX(requester_id, addressee_id) = ?`
        )
        .get(lo, hi);
    },

    areFriends(userA, userB) {
      const row = this.findPair(userA, userB);
      return Boolean(row && row.status === 'accepted');
    },

    listAcceptedFriends(userId) {
      return db
        .prepare(
          `SELECT
             f.id AS friendship_id,
             u.id,
             u.username,
             u.display_name,
             u.title,
             u.country_code,
             u.avatar_url,
             u.last_online_at
           FROM friendships f
           JOIN users u
             ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
           WHERE f.status = 'accepted'
             AND (f.requester_id = ? OR f.addressee_id = ?)
             AND u.account_status = 'active'
           ORDER BY u.username ASC`
        )
        .all(userId, userId, userId);
    },

    listRequests(userId) {
      const incoming = db
        .prepare(
          `SELECT f.id, f.requester_id, f.created_at,
                  u.username, u.display_name, u.title, u.country_code, u.avatar_url
           FROM friendships f
           JOIN users u ON u.id = f.requester_id
           WHERE f.addressee_id = ? AND f.status = 'pending'
           ORDER BY f.created_at DESC`
        )
        .all(userId);

      const outgoing = db
        .prepare(
          `SELECT f.id, f.addressee_id, f.created_at,
                  u.username, u.display_name, u.title, u.country_code, u.avatar_url
           FROM friendships f
           JOIN users u ON u.id = f.addressee_id
           WHERE f.requester_id = ? AND f.status = 'pending'
           ORDER BY f.created_at DESC`
        )
        .all(userId);

      return { incoming, outgoing };
    },

    createRequest(requesterId, addresseeId) {
      const res = db
        .prepare(
          `INSERT INTO friendships (requester_id, addressee_id, status)
           VALUES (?, ?, 'pending')`
        )
        .run(requesterId, addresseeId);
      return db.prepare(`SELECT * FROM friendships WHERE id = ?`).get(Number(res.lastInsertRowid));
    },

    reopenDeclined(id, requesterId, addresseeId) {
      db.prepare(
        `UPDATE friendships
         SET requester_id = ?, addressee_id = ?, status = 'pending', created_at = datetime('now')
         WHERE id = ?`
      ).run(requesterId, addresseeId, id);
      return db.prepare(`SELECT * FROM friendships WHERE id = ?`).get(id);
    },

    acceptById(id, addresseeId) {
      const res = db
        .prepare(
          `UPDATE friendships
           SET status = 'accepted'
           WHERE id = ? AND addressee_id = ? AND status = 'pending'`
        )
        .run(id, addresseeId);
      if (res.changes === 0) return null;
      return db.prepare(`SELECT * FROM friendships WHERE id = ?`).get(id);
    },

    declineById(id, addresseeId) {
      const res = db
        .prepare(
          `UPDATE friendships
           SET status = 'declined', created_at = datetime('now')
           WHERE id = ? AND addressee_id = ? AND status = 'pending'`
        )
        .run(id, addresseeId);
      return res.changes > 0;
    },

    deleteFriendship(userA, userB) {
      const lo = Math.min(userA, userB);
      const hi = Math.max(userA, userB);
      const res = db
        .prepare(
          `DELETE FROM friendships
           WHERE MIN(requester_id, addressee_id) = ?
             AND MAX(requester_id, addressee_id) = ?`
        )
        .run(lo, hi);
      return res.changes > 0;
    },
  };
}
