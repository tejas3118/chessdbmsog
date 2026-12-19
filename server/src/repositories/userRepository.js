const SAFE_USER_COLS = `
  id, username, email, display_name, country_code, bio, title, role,
  account_status, streak_days, profile_views, created_at, last_online_at
`;

const PUBLIC_USER_COLS = `
  id, username, display_name, country_code, bio, title,
  account_status, streak_days, profile_views, created_at, last_online_at
`;

export function createUserRepository(db) {
  return {
    findById(id) {
      return db
        .prepare(`SELECT ${SAFE_USER_COLS} FROM users WHERE id = ?`)
        .get(id);
    },

    findAuthById(id) {
      return db
        .prepare(`SELECT id, username, email, password_hash, role, account_status FROM users WHERE id = ?`)
        .get(id);
    },

    findAuthByUsernameOrEmail(identifier) {
      return db
        .prepare(
          `SELECT id, username, email, password_hash, role, account_status
           FROM users
           WHERE username = ? OR LOWER(email) = LOWER(?)`
        )
        .get(identifier, identifier);
    },

    findByUsername(username) {
      return db
        .prepare(`SELECT ${PUBLIC_USER_COLS} FROM users WHERE username = ?`)
        .get(username);
    },

    existsByUsername(username) {
      return Boolean(
        db.prepare(`SELECT 1 FROM users WHERE username = ?`).get(username)
      );
    },

    existsByEmail(email) {
      return Boolean(
        db.prepare(`SELECT 1 FROM users WHERE LOWER(email) = LOWER(?)`).get(email)
      );
    },

    createUserWithStartingRating({ username, email, passwordHash, displayName, startingRating }) {
      const tx = db.transaction(() => {
        const res = db
          .prepare(
            `INSERT INTO users (username, email, password_hash, display_name, last_online_at)
             VALUES (?, ?, ?, ?, datetime('now'))`
          )
          .run(username, email, passwordHash, displayName);
        const userId = Number(res.lastInsertRowid);

        if (startingRating !== 1200) {
          db.prepare(
            `UPDATE ratings
             SET rating = ?, updated_at = datetime('now')
             WHERE user_id = ? AND category IN ('bullet', 'blitz', 'rapid')`
          ).run(startingRating, userId);
        }

        return this.findById(userId);
      });
      return tx();
    },

    getRatings(userId) {
      return db
        .prepare(
          `SELECT category, rating, rating_deviation, updated_at
           FROM ratings
           WHERE user_id = ?
           ORDER BY category`
        )
        .all(userId);
    },

    getPreferences(userId) {
      return db
        .prepare(
          `SELECT board_theme, piece_set, coordinates, piece_notation,
                  animation_speed, sound_theme, show_legal_moves,
                  highlight_last_move, play_sounds, white_always_on_bottom
           FROM user_preferences
           WHERE user_id = ?`
        )
        .get(userId);
    },

    getStats(userId) {
      return db
        .prepare(
          `SELECT time_class, wins, draws, losses, total
           FROM v_user_game_stats
           WHERE user_id = ?`
        )
        .all(userId);
    },

    updateProfile(userId, fields) {
      const sets = [];
      const values = [];
      for (const col of ['display_name', 'country_code', 'bio']) {
        if (fields[col] !== undefined) {
          sets.push(`${col} = ?`);
          values.push(fields[col]);
        }
      }
      if (sets.length > 0) {
        values.push(userId);
        db.prepare(`UPDATE users SET ${sets.join(', ')} WHERE id = ?`).run(...values);
      }
      return this.findById(userId);
    },

    updatePreferences(userId, fields) {
      const allowed = [
        'board_theme',
        'piece_set',
        'coordinates',
        'piece_notation',
        'animation_speed',
        'sound_theme',
        'show_legal_moves',
        'highlight_last_move',
        'play_sounds',
        'white_always_on_bottom',
      ];
      const sets = [];
      const values = [];
      for (const col of allowed) {
        if (fields[col] !== undefined) {
          sets.push(`${col} = ?`);
          values.push(typeof fields[col] === 'boolean' ? (fields[col] ? 1 : 0) : fields[col]);
        }
      }
      if (sets.length > 0) {
        values.push(userId);
        db.prepare(`UPDATE user_preferences SET ${sets.join(', ')} WHERE user_id = ?`).run(...values);
      }
      return this.getPreferences(userId);
    },

    updatePasswordHash(userId, passwordHash) {
      db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(passwordHash, userId);
    },

    updateEmail(userId, email) {
      db.prepare(`UPDATE users SET email = ? WHERE id = ?`).run(email, userId);
      return this.findById(userId);
    },

    softCloseAccount(userId) {
      db.prepare(`UPDATE users SET account_status = 'closed' WHERE id = ?`).run(userId);
    },

    touchLastOnlineIfStale(userId) {
      db.prepare(
        `UPDATE users
         SET last_online_at = datetime('now')
         WHERE id = ?
           AND (last_online_at IS NULL OR last_online_at <= datetime('now', '-1 minute'))`
      ).run(userId);
    },

    incrementProfileViews(userId) {
      db.prepare(`UPDATE users SET profile_views = profile_views + 1 WHERE id = ?`).run(userId);
    },
  };
}
