export function createPasswordResetRepository(db) {
  return {
    invalidateActiveForUser(userId) {
      db.prepare(
        `UPDATE password_reset_otps
         SET used_at = datetime('now')
         WHERE user_id = ? AND used_at IS NULL`
      ).run(userId);
    },

    createOtp({ userId, otpHash, ttlMinutes, maxAttempts = 5 }) {
      const res = db
        .prepare(
          `INSERT INTO password_reset_otps (user_id, otp_hash, max_attempts, expires_at)
           VALUES (?, ?, ?, datetime('now', ?))`
        )
        .run(userId, otpHash, maxAttempts, `+${Number(ttlMinutes)} minutes`);
      return Number(res.lastInsertRowid);
    },

    findLatestActiveByUser(userId) {
      return db
        .prepare(
          `SELECT id, user_id, otp_hash, reset_token_hash, attempts, max_attempts,
                  expires_at, verified_at, used_at, created_at
           FROM password_reset_otps
           WHERE user_id = ?
             AND used_at IS NULL
             AND verified_at IS NULL
             AND expires_at > datetime('now')
           ORDER BY id DESC
           LIMIT 1`
        )
        .get(userId);
    },

    incrementAttempts(id) {
      db.prepare(
        `UPDATE password_reset_otps
         SET attempts = attempts + 1
         WHERE id = ?`
      ).run(id);
      return db
        .prepare(`SELECT id, attempts, max_attempts FROM password_reset_otps WHERE id = ?`)
        .get(id);
    },

    markUsed(id) {
      db.prepare(
        `UPDATE password_reset_otps
         SET used_at = datetime('now')
         WHERE id = ? AND used_at IS NULL`
      ).run(id);
    },

    markVerifiedWithResetToken({ id, resetTokenHash, ttlMinutes }) {
      const res = db
        .prepare(
          `UPDATE password_reset_otps
           SET verified_at = datetime('now'),
               reset_token_hash = ?,
               expires_at = datetime('now', ?)
           WHERE id = ?
             AND used_at IS NULL
             AND verified_at IS NULL`
        )
        .run(resetTokenHash, `+${Number(ttlMinutes)} minutes`, id);
      return res.changes === 1;
    },

    findActiveByResetTokenHash(resetTokenHash) {
      return db
        .prepare(
          `SELECT id, user_id, expires_at, verified_at, used_at
           FROM password_reset_otps
           WHERE reset_token_hash = ?
             AND verified_at IS NOT NULL
             AND used_at IS NULL
             AND expires_at > datetime('now')`
        )
        .get(resetTokenHash);
    },
  };
}
