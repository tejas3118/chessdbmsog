const SAFE_USER_COLS = `
  id, username, email, display_name, country_code, bio, title, role,
  account_status, streak_days, profile_views, created_at, last_online_at,
  first_name, last_name, location, language, content_language, timezone,
  otb_type, otb_rating, avatar_url, about_me
`;

const PUBLIC_USER_COLS = `
  id, username, display_name, country_code, bio, title,
  account_status, streak_days, profile_views, created_at, last_online_at,
  avatar_url, first_name, last_name, location, about_me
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

    findAuthByEmail(email) {
      return db
        .prepare(
          `SELECT id, username, email, password_hash, role, account_status
           FROM users
           WHERE LOWER(email) = LOWER(?)`
        )
        .get(email);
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

    searchByUsernamePrefix(prefix, limit = 10) {
      return db
        .prepare(
          `SELECT id, username, display_name, title, country_code
           FROM users
           WHERE account_status = 'active'
             AND username LIKE ? || '%'
           ORDER BY username ASC
           LIMIT ?`
        )
        .all(prefix, Math.min(Math.max(Number(limit) || 10, 1), 10));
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
                  highlight_last_move, play_sounds, white_always_on_bottom,
                  sound_volume, allow_premoves, auto_queen,
                  coach_id, coach_voice, coach_autosave
           FROM user_preferences
           WHERE user_id = ?`
        )
        .get(userId);
    },

    listCoaches() {
      return db.prepare(`SELECT * FROM coaches ORDER BY id ASC`).all();
    },

    listCoachLines(coachId) {
      return db
        .prepare(
          `SELECT id, coach_id, event, level, text
           FROM coach_lines
           WHERE coach_id = ? OR coach_id IS NULL
           ORDER BY coach_id DESC, id ASC`
        )
        .all(Number(coachId));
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

    isUsernameTaken(username, excludeUserId) {
      return Boolean(
        db
          .prepare(`SELECT 1 FROM users WHERE LOWER(username) = LOWER(?) AND id != ?`)
          .get(username, excludeUserId)
      );
    },

    updateProfile(userId, fields) {
      const allowed = [
        'username',
        'display_name',
        'country_code',
        'bio',
        'first_name',
        'last_name',
        'location',
        'language',
        'content_language',
        'timezone',
        'otb_type',
        'otb_rating',
        'avatar_url',
        'about_me',
      ];
      const nextFields = { ...fields };
      if (
        (nextFields.first_name !== undefined || nextFields.last_name !== undefined) &&
        nextFields.display_name === undefined
      ) {
        const current = this.findById(userId);
        const first = (nextFields.first_name !== undefined ? nextFields.first_name : current?.first_name) || '';
        const last = (nextFields.last_name !== undefined ? nextFields.last_name : current?.last_name) || '';
        const combined = [first.trim(), last.trim()].filter(Boolean).join(' ').slice(0, 50);
        if (combined) {
          nextFields.display_name = combined;
        }
      }
      const sets = [];
      const values = [];
      for (const col of allowed) {
        if (nextFields[col] !== undefined) {
          sets.push(`${col} = ?`);
          values.push(nextFields[col]);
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
        'sound_volume',
        'allow_premoves',
        'auto_queen',
        'coach_id',
        'coach_voice',
        'coach_autosave',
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

    getRatingHistory(userId, category = null) {
      if (category) {
        return db
          .prepare(
            `SELECT id, category, rating_before, rating_after, game_id, recorded_at
             FROM rating_history
             WHERE user_id = ? AND category = ?
             ORDER BY id ASC`
          )
          .all(userId, category);
      }
      return db
        .prepare(
          `SELECT id, category, rating_before, rating_after, game_id, recorded_at
           FROM rating_history
           WHERE user_id = ?
           ORDER BY id ASC`
        )
        .all(userId);
    },

    getDetailedStats(userId) {
      const byTimeClass = this.getStats(userId);

      // Gaps-and-islands SQL for current and longest win streaks
      const streaks = db
        .prepare(
          `WITH UserGames AS (
             SELECT
               g.id,
               g.started_at,
               CASE
                 WHEN (g.white_user_id = ? AND g.result = '1-0')
                   OR (g.black_user_id = ? AND g.result = '0-1')
                 THEN 1 ELSE 0
               END AS is_win,
               ROW_NUMBER() OVER (ORDER BY g.started_at ASC, g.id ASC) AS rn
             FROM games g
             WHERE g.status = 'finished'
               AND (g.white_user_id = ? OR g.black_user_id = ?)
           ),
           WinIslands AS (
             SELECT
               rn,
               rn - ROW_NUMBER() OVER (ORDER BY rn ASC) AS grp
             FROM UserGames
             WHERE is_win = 1
           ),
           IslandSizes AS (
             SELECT grp, COUNT(*) AS streak_len, MAX(rn) AS end_rn
             FROM WinIslands
             GROUP BY grp
           ),
           MaxRn AS (
             SELECT COALESCE(MAX(rn), 0) AS total_rn FROM UserGames
           )
           SELECT
             COALESCE((SELECT MAX(streak_len) FROM IslandSizes), 0) AS longest_win_streak,
             COALESCE((
               SELECT streak_len
               FROM IslandSizes, MaxRn
               WHERE end_rn = total_rn
             ), 0) AS current_win_streak`
        )
        .get(userId, userId, userId, userId);

      const lengthRow = db
        .prepare(
          `SELECT ROUND(COALESCE(AVG(ply_cnt), 0), 1) AS avg_plies
           FROM (
             SELECT g.id, COUNT(m.ply) AS ply_cnt
             FROM games g
             LEFT JOIN moves m ON m.game_id = g.id
             WHERE g.status = 'finished'
               AND (g.white_user_id = ? OR g.black_user_id = ?)
             GROUP BY g.id
           )`
        )
        .get(userId, userId);

      const topOpening = db
        .prepare(
          `SELECT pattern, COUNT(*) AS games_count
           FROM (
             SELECT
               g.id,
               MAX(CASE WHEN m.ply = 1 THEN m.san END) || ' ' ||
               COALESCE(MAX(CASE WHEN m.ply = 2 THEN m.san END), '') || ' ' ||
               COALESCE(MAX(CASE WHEN m.ply = 3 THEN m.san END), '') AS pattern
             FROM games g
             JOIN moves m ON m.game_id = g.id AND m.ply IN (1, 2, 3)
             WHERE g.status = 'finished'
               AND (g.white_user_id = ? OR g.black_user_id = ?)
             GROUP BY g.id
             HAVING MAX(CASE WHEN m.ply = 1 THEN m.san END) IS NOT NULL
           )
           GROUP BY pattern
           ORDER BY games_count DESC, pattern ASC
           LIMIT 1`
        )
        .get(userId, userId);

      return {
        byTimeClass,
        currentWinStreak: streaks?.current_win_streak ?? 0,
        longestWinStreak: streaks?.longest_win_streak ?? 0,
        avgPlies: lengthRow?.avg_plies ?? 0,
        topThreePlies: topOpening ? { pattern: topOpening.pattern.trim(), count: topOpening.games_count } : null,
      };
    },
  };
}
