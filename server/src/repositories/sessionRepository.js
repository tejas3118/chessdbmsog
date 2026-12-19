export function createSessionRepository(db) {
  return {
    createSession({ userId, tokenHash, deviceInfo, ttlDays }) {
      const res = db
        .prepare(
          `INSERT INTO sessions (user_id, token_hash, device_info, expires_at)
           VALUES (?, ?, ?, datetime('now', ?))`
        )
        .run(userId, tokenHash, deviceInfo ?? null, `+${ttlDays} days`);
      return Number(res.lastInsertRowid);
    },

    findActiveSessionWithUser(tokenHash) {
      return db
        .prepare(
          `SELECT s.id AS session_id, s.user_id, s.expires_at, s.revoked_at,
                  u.username, u.email, u.display_name, u.country_code, u.bio,
                  u.title, u.role, u.account_status, u.streak_days,
                  u.profile_views, u.created_at, u.last_online_at
           FROM sessions s
           JOIN users u ON u.id = s.user_id
           WHERE s.token_hash = ?
             AND s.revoked_at IS NULL
             AND s.expires_at > datetime('now')`
        )
        .get(tokenHash);
    },

    revokeById(sessionId) {
      db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE id = ? AND revoked_at IS NULL`).run(
        sessionId
      );
    },

    revokeAllForUser(userId) {
      db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`).run(
        userId
      );
    },

    revokeOtherForUser(userId, keepSessionId) {
      db.prepare(
        `UPDATE sessions
         SET revoked_at = datetime('now')
         WHERE user_id = ? AND id <> ? AND revoked_at IS NULL`
      ).run(userId, keepSessionId);
    },
  };
}
