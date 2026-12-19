export function classifyTimeControl(baseSeconds) {
  if (baseSeconds < 180) return 'bullet';
  if (baseSeconds < 600) return 'blitz';
  return 'rapid';
}

export function formatTimeControlLabel(baseSeconds, incrementSeconds) {
  const mins = Math.floor(baseSeconds / 60);
  const secs = baseSeconds % 60;
  const baseStr = secs === 0 ? `${mins}` : `${baseSeconds}s`;
  if (incrementSeconds > 0) {
    return `${baseStr} | ${incrementSeconds}`;
  }
  return secs === 0 ? `${mins} min` : `${baseSeconds} sec`;
}

export function createChallengeRepository(db) {
  return {
    findTimeControlById(id) {
      return db.prepare(`SELECT * FROM time_controls WHERE id = ?`).get(id);
    },

    listTimeControls() {
      return db
        .prepare(`SELECT * FROM time_controls ORDER BY base_seconds ASC, increment_seconds ASC`)
        .all();
    },

    findOrCreateTimeControl({ baseSeconds, incrementSeconds }) {
      const existing = db
        .prepare(
          `SELECT * FROM time_controls WHERE base_seconds = ? AND increment_seconds = ?`
        )
        .get(baseSeconds, incrementSeconds);
      if (existing) return existing;

      const timeClass = classifyTimeControl(baseSeconds);
      const label = formatTimeControlLabel(baseSeconds, incrementSeconds);
      const res = db
        .prepare(
          `INSERT INTO time_controls (label, time_class, base_seconds, increment_seconds)
           VALUES (?, ?, ?, ?)`
        )
        .run(label, timeClass, baseSeconds, incrementSeconds);
      return this.findTimeControlById(Number(res.lastInsertRowid));
    },

    createChallenge({
      creatorId,
      targetUserId,
      timeControlId,
      isRated,
      colorPreference,
      ratingMin,
      ratingMax,
      linkToken,
    }) {
      const res = db
        .prepare(
          `INSERT INTO game_challenges (
             creator_id, target_user_id, time_control_id, is_rated,
             color_preference, rating_min, rating_max, status, link_token, expires_at
           )
           VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, datetime('now', '+1 day'))`
        )
        .run(
          creatorId,
          targetUserId ?? null,
          timeControlId,
          isRated ? 1 : 0,
          colorPreference ?? 'random',
          ratingMin ?? null,
          ratingMax ?? null,
          linkToken ?? null
        );
      return this.findById(Number(res.lastInsertRowid));
    },

    findById(id) {
      return db
        .prepare(
          `SELECT gc.*, u.username AS creator_username, tc.label AS time_control_label,
                  tc.time_class, tc.base_seconds, tc.increment_seconds
           FROM game_challenges gc
           JOIN users u ON u.id = gc.creator_id
           JOIN time_controls tc ON tc.id = gc.time_control_id
           WHERE gc.id = ?`
        )
        .get(id);
    },

    findByToken(token) {
      return db
        .prepare(
          `SELECT gc.*, u.username AS creator_username, tc.label AS time_control_label,
                  tc.time_class, tc.base_seconds, tc.increment_seconds
           FROM game_challenges gc
           JOIN users u ON u.id = gc.creator_id
           JOIN time_controls tc ON tc.id = gc.time_control_id
           WHERE gc.link_token = ?`
        )
        .get(token);
    },

    findOpenPublic() {
      return db
        .prepare(
          `SELECT gc.*, u.username AS creator_username, r.rating AS creator_rating,
                  tc.label AS time_control_label, tc.time_class, tc.base_seconds, tc.increment_seconds
           FROM game_challenges gc
           JOIN users u ON u.id = gc.creator_id
           JOIN time_controls tc ON tc.id = gc.time_control_id
           JOIN ratings r ON r.user_id = gc.creator_id AND r.category = tc.time_class
           WHERE gc.status = 'open'
             AND gc.target_user_id IS NULL
             AND gc.link_token IS NULL
             AND gc.expires_at > datetime('now')
           ORDER BY gc.created_at DESC`
        )
        .all();
    },

    markAccepted(id, gameId) {
      const res = db
        .prepare(
          `UPDATE game_challenges
           SET status = 'accepted', game_id = ?
           WHERE id = ? AND status = 'open'`
        )
        .run(gameId, id);
      return res.changes > 0;
    },

    markCancelled(id, userId) {
      const res = db
        .prepare(
          `UPDATE game_challenges
           SET status = 'cancelled'
           WHERE id = ? AND (creator_id = ? OR target_user_id = ?) AND status = 'open'`
        )
        .run(id, userId, userId);
      return res.changes > 0;
    },
  };
}
