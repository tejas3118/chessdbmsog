export function createPuzzleRepository(db) {
  return {
    findById(id) {
      return db.prepare(`SELECT * FROM puzzles WHERE id = ?`).get(id);
    },

    getThemesForPuzzle(puzzleId) {
      return db
        .prepare(
          `SELECT t.name
           FROM themes t
           JOIN puzzle_themes pt ON pt.theme_id = t.id
           WHERE pt.puzzle_id = ?
           ORDER BY t.name ASC`
        )
        .all(puzzleId)
        .map((r) => r.name);
    },

    findNextForUser({ userId, rating = 1200 }) {
      const bands = [150, 400, 3000];
      for (const band of bands) {
        const sql = userId
          ? `SELECT p.*
             FROM puzzles p
             WHERE p.rating BETWEEN ? AND ?
               AND NOT EXISTS (
                 SELECT 1 FROM puzzle_attempts pa
                 WHERE pa.puzzle_id = p.id AND pa.user_id = ?
               )
             ORDER BY ABS(p.rating - ?) ASC, RANDOM()
             LIMIT 1`
          : `SELECT p.*
             FROM puzzles p
             WHERE p.rating BETWEEN ? AND ?
             ORDER BY RANDOM()
             LIMIT 1`;

        const row = userId
          ? db.prepare(sql).get(rating - band, rating + band, userId, rating)
          : db.prepare(sql).get(rating - band, rating + band);
        if (row) return row;
      }

      // Fallback if user has attempted all puzzles: pick least recently attempted
      if (userId) {
        return db
          .prepare(
            `SELECT p.* FROM puzzles p ORDER BY RANDOM() LIMIT 1`
          )
          .get();
      }
      return null;
    },

    findDaily(dateStr = null) {
      if (dateStr) {
        return db
          .prepare(`SELECT * FROM puzzles WHERE daily_date = ?`)
          .get(dateStr);
      }
      const today = new Date().toISOString().slice(0, 10);
      return (
        db.prepare(`SELECT * FROM puzzles WHERE daily_date = ?`).get(today) ||
        db
          .prepare(
            `SELECT * FROM puzzles WHERE daily_date IS NOT NULL ORDER BY daily_date DESC LIMIT 1`
          )
          .get()
      );
    },

    findSolvedAttempt(userId, puzzleId) {
      if (!userId) return null;
      return db
        .prepare(
          `SELECT rating_before, rating_after
           FROM puzzle_attempts
           WHERE user_id = ? AND puzzle_id = ? AND solved = 1
           ORDER BY id DESC LIMIT 1`
        )
        .get(userId, puzzleId);
    },

    finishAttemptTransaction({
      userId,
      puzzleId,
      puzzleRating,
      solved,
      usedHint,
      timeMs,
    }) {
      const maxAttempts = 5;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const ratingRow = userId
            ? db
                .prepare(
                  `SELECT rating, version FROM ratings WHERE user_id = ? AND category = 'puzzle'`
                )
                .get(userId)
            : null;

          const tx = db.transaction(() => {
            db.prepare(
              `UPDATE puzzles SET nb_plays = nb_plays + 1 WHERE id = ?`
            ).run(puzzleId);

            if (!userId || !ratingRow) {
              return { ratingBefore: null, ratingAfter: null };
            }

            const ratingBefore = ratingRow.rating;
            const expected =
              1 / (1 + Math.pow(10, (puzzleRating - ratingBefore) / 400));
            const k = 24;
            let delta;
            if (solved) {
              const fullGain = Math.round(k * (1 - expected));
              delta = usedHint ? Math.round(fullGain * 0.5) : fullGain;
            } else {
              delta = Math.round(k * (0 - expected));
            }
            const ratingAfter = Math.max(100, ratingBefore + delta);

            const upd = db
              .prepare(
                `UPDATE ratings
                 SET rating = ?, version = version + 1, updated_at = datetime('now')
                 WHERE user_id = ? AND category = 'puzzle' AND version = ?`
              )
              .run(ratingAfter, userId, ratingRow.version);

            if (upd.changes === 0) {
              const err = new Error('STALE_RATING_VERSION');
              err.code = 'STALE_RATING_VERSION';
              throw err;
            }

            db.prepare(
              `INSERT INTO puzzle_attempts (
                 user_id, puzzle_id, solved, used_hint, time_ms, rating_before, rating_after
               )
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            ).run(
              userId,
              puzzleId,
              solved ? 1 : 0,
              usedHint ? 1 : 0,
              Math.max(0, Math.round(timeMs)),
              ratingBefore,
              ratingAfter
            );

            return { ratingBefore, ratingAfter };
          });

          return tx.immediate();
        } catch (err) {
          if (
            (err.code === 'SQLITE_BUSY' || err.code === 'STALE_RATING_VERSION') &&
            attempt < maxAttempts
          ) {
            continue;
          }
          throw err;
        }
      }
      throw new Error('Failed to record puzzle attempt');
    },

    getStats(userId) {
      const summary = db
        .prepare(
          `SELECT
             COUNT(*) AS total_attempts,
             COALESCE(SUM(CASE WHEN solved = 1 THEN 1 ELSE 0 END), 0) AS solved_count,
             ROUND(COALESCE(100.0 * AVG(solved), 0), 1) AS success_rate
           FROM puzzle_attempts
           WHERE user_id = ?`
        )
        .get(userId);

      // Current daily-solve streak using gaps-and-islands on distinct solved daily_date
      const dailyStreak = db
        .prepare(
          `WITH SolvedDays AS (
             SELECT DISTINCT p.daily_date
             FROM puzzle_attempts pa
             JOIN puzzles p ON p.id = pa.puzzle_id
             WHERE pa.user_id = ? AND pa.solved = 1 AND p.daily_date IS NOT NULL
           ),
           Numbered AS (
             SELECT
               daily_date,
               julianday(daily_date) - ROW_NUMBER() OVER (ORDER BY daily_date ASC) AS grp
             FROM SolvedDays
           ),
           Islands AS (
             SELECT grp, COUNT(*) AS streak_len, MAX(daily_date) AS end_date
             FROM Numbered
             GROUP BY grp
           )
           SELECT COALESCE(
             (SELECT streak_len FROM Islands ORDER BY end_date DESC LIMIT 1),
             0
           ) AS current_daily_streak`
        )
        .get(userId);

      const themeStats = db
        .prepare(
          `SELECT
             t.name,
             COUNT(*) AS attempts,
             SUM(pa.solved) AS solved,
             ROUND(100.0 * AVG(pa.solved), 1) AS success_rate
           FROM puzzle_attempts pa
           JOIN puzzle_themes pt ON pt.puzzle_id = pa.puzzle_id
           JOIN themes t ON t.id = pt.theme_id
           WHERE pa.user_id = ?
           GROUP BY t.id, t.name
           ORDER BY success_rate DESC, attempts DESC`
        )
        .all(userId);

      const bestTheme = themeStats.length > 0 ? themeStats[0] : null;
      const worstTheme =
        themeStats.length > 0 ? themeStats[themeStats.length - 1] : null;

      return {
        totalAttempts: summary.total_attempts,
        solvedCount: summary.solved_count,
        successRate: summary.success_rate,
        currentDailyStreak: dailyStreak?.current_daily_streak ?? 0,
        bestTheme,
        worstTheme,
      };
    },
  };
}
