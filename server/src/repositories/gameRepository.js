export function createGameRepository(db) {
  return {
    findActiveGameForUser(userId) {
      return db
        .prepare(
          `SELECT id, bot_id FROM games
           WHERE status = 'active' AND (white_user_id = ? OR black_user_id = ?)
           LIMIT 1`
        )
        .get(userId, userId);
    },

    cleanupStaleGames(userId = null, { closeBotGames = false } = {}) {
      const run = db.transaction(() => {
        const whereUser = userId
          ? 'AND (g.white_user_id = ? OR g.black_user_id = ?)'
          : '';
        const params = userId ? [userId, userId] : [];
        const rows = db
          .prepare(
            `SELECT g.id, g.status, g.bot_id, g.white_user_id, g.black_user_id,
                    g.white_time_ms, g.black_time_ms, g.last_move_at, g.started_at,
                    (SELECT COUNT(*) FROM moves m WHERE m.game_id = g.id) AS move_count
             FROM games g
             WHERE g.status IN ('waiting', 'active') ${whereUser}`
          )
          .all(...params);

        let closed = 0;
        const now = Date.now();
        for (const g of rows) {
          if (g.move_count === 0) {
            const refTime = new Date(g.started_at).getTime();
            if (Number.isFinite(refTime) && now - refTime > 60 * 1000) {
              db.prepare(
                `UPDATE games SET status = 'aborted', result = NULL, termination = 'aborted', ended_at = CURRENT_TIMESTAMP WHERE id = ?`
              ).run(g.id);
              closed++;
            }
            continue;
          }
          if (g.bot_id !== null) {
            const refTime = new Date(g.last_move_at || g.started_at).getTime();
            const isStaleBot = closeBotGames || (Number.isFinite(refTime) && now - refTime > 30 * 60 * 1000);
            if (isStaleBot) {
              const result = g.white_user_id ? '0-1' : '1-0';
              db.prepare(
                `UPDATE games SET status = 'finished', result = ?, termination = 'abandonment', ended_at = CURRENT_TIMESTAMP WHERE id = ?`
              ).run(result, g.id);
              closed++;
            }
            continue;
          }
          const refTime = new Date(g.last_move_at || g.started_at).getTime();
          const isWhiteTurn = g.move_count % 2 === 0;
          const activeMs = isWhiteTurn ? g.white_time_ms : g.black_time_ms;
          if (Number.isFinite(refTime) && activeMs != null && now - refTime > activeMs) {
            const result = isWhiteTurn ? '0-1' : '1-0';
            db.prepare(
              `UPDATE games SET status = 'finished', result = ?, termination = 'timeout', ended_at = CURRENT_TIMESTAMP WHERE id = ?`
            ).run(result, g.id);
            closed++;
          }
        }
        return closed;
      });
      return run();
    },

    resignOrAbortActiveGame(gameId, userId) {
      const g = db
        .prepare(
          `SELECT g.id, g.status, g.bot_id, g.white_user_id, g.black_user_id,
                  (SELECT COUNT(*) FROM moves m WHERE m.game_id = g.id) AS move_count
           FROM games g WHERE g.id = ?`
        )
        .get(Number(gameId));
      if (!g) return { error: 'NOT_FOUND' };
      if (g.white_user_id !== userId && g.black_user_id !== userId) {
        return { error: 'FORBIDDEN' };
      }
      if (g.status !== 'active' && g.status !== 'waiting') {
        return { ok: true, status: g.status };
      }
      if (g.move_count < 2) {
        db.prepare(
          `UPDATE games SET status = 'aborted', result = NULL, termination = 'aborted', ended_at = CURRENT_TIMESTAMP WHERE id = ?`
        ).run(g.id);
        return { ok: true, status: 'aborted' };
      }
      const isWhite = g.white_user_id === userId;
      const result = isWhite ? '0-1' : '1-0';
      db.prepare(
        `UPDATE games SET status = 'finished', result = ?, termination = 'resignation', ended_at = CURRENT_TIMESTAMP WHERE id = ?`
      ).run(result, g.id);
      return { ok: true, status: 'finished', result };
    },

    createGame({
      whiteUserId,
      blackUserId,
      timeControlId,
      isRated,
      variant = 'standard',
      initialFen,
      whiteTimeMs,
      blackTimeMs,
    }) {
      const res = db
        .prepare(
          `INSERT INTO games (
             white_user_id, black_user_id, bot_id, time_control_id, is_rated,
             status, initial_fen, current_fen, pgn, white_time_ms, black_time_ms, variant
           )
           VALUES (?, ?, NULL, ?, ?, 'active', ?, ?, '', ?, ?, ?)`
        )
        .run(
          whiteUserId,
          blackUserId,
          timeControlId,
          isRated ? 1 : 0,
          initialFen,
          initialFen,
          whiteTimeMs,
          blackTimeMs,
          variant
        );
      return this.findGameRow(Number(res.lastInsertRowid));
    },

    closeActiveBotGamesForUser(userId) {
      const rows = db
        .prepare(
          `SELECT g.id, g.white_user_id,
                  (SELECT COUNT(*) FROM moves m WHERE m.game_id = g.id) AS move_count
           FROM games g
           WHERE g.status = 'active'
             AND g.bot_id IS NOT NULL
             AND (g.white_user_id = ? OR g.black_user_id = ?)`
        )
        .all(userId, userId);

      for (const g of rows) {
        if (g.move_count === 0) {
          db.prepare(
            `UPDATE games
             SET status = 'aborted',
                 result = NULL,
                 termination = 'aborted',
                 ended_at = datetime('now'),
                 version = version + 1
             WHERE id = ? AND status = 'active'`
          ).run(g.id);
        } else {
          const result = g.white_user_id ? '0-1' : '1-0';
          db.prepare(
            `UPDATE games
             SET status = 'finished',
                 result = ?,
                 termination = 'abandonment',
                 ended_at = datetime('now'),
                 version = version + 1
             WHERE id = ? AND status = 'active'`
          ).run(result, g.id);
        }
      }
      return rows.length;
    },

    createBotGame({
      whiteUserId,
      blackUserId,
      botId,
      timeControlId,
      initialFen,
      whiteTimeMs,
      blackTimeMs,
    }) {
      const humanUserId = whiteUserId ?? blackUserId;
      const tx = db.transaction(() => {
        if (humanUserId) {
          this.closeActiveBotGamesForUser(humanUserId);
        }
        const res = db
          .prepare(
            `INSERT INTO games (
               white_user_id, black_user_id, bot_id, time_control_id, is_rated,
               status, initial_fen, current_fen, pgn, white_time_ms, black_time_ms
             )
             VALUES (?, ?, ?, ?, 0, 'active', ?, ?, '', ?, ?)`
          )
          .run(
            whiteUserId ?? null,
            blackUserId ?? null,
            botId,
            timeControlId,
            initialFen,
            initialFen,
            whiteTimeMs,
            blackTimeMs
          );
        return this.findGameRow(Number(res.lastInsertRowid));
      });
      return tx();
    },

    undoBotMoves({ gameId, minPlyToKeep, fenAfter, pgn }) {
      const tx = db.transaction(() => {
        db.prepare(`DELETE FROM moves WHERE game_id = ? AND ply > ?`).run(
          gameId,
          minPlyToKeep
        );
        db.prepare(
          `UPDATE games
           SET current_fen = ?,
               pgn = ?,
               last_move_at = datetime('now'),
               version = version + 1
           WHERE id = ? AND status = 'active'`
        ).run(fenAfter, pgn, gameId);
      });
      tx();
    },

    findGameRow(gameId) {
      return db.prepare(`SELECT * FROM games WHERE id = ?`).get(gameId);
    },

    findGameWithDetails(gameId) {
      const game = db
        .prepare(
          `SELECT g.*,
                  wu.username AS white_username, wu.display_name AS white_display_name,
                  bu.username AS black_username, bu.display_name AS black_display_name,
                  tc.label AS time_control_label, tc.time_class, tc.base_seconds, tc.increment_seconds
           FROM games g
           LEFT JOIN users wu ON wu.id = g.white_user_id
           LEFT JOIN users bu ON bu.id = g.black_user_id
           JOIN time_controls tc ON tc.id = g.time_control_id
           WHERE g.id = ?`
        )
        .get(gameId);
      if (!game) return null;

      const moves = db
        .prepare(
          `SELECT ply, san, uci, fen_after, time_spent_ms, classification, created_at
           FROM moves
           WHERE game_id = ?
           ORDER BY ply ASC`
        )
        .all(gameId);

      const variantResult = db.prepare('SELECT termination FROM game_variant_results WHERE game_id = ?').get(gameId);
      return { ...game, termination: variantResult?.termination || game.termination, moves };
    },

    recordMoveAndUpdateGame({
      gameId,
      ply,
      san,
      uci,
      fenAfter,
      timeSpentMs,
      pgn,
      whiteTimeMs,
      blackTimeMs,
    }) {
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(gameId, ply, san, uci, fenAfter, timeSpentMs);

        db.prepare(
          `UPDATE games
           SET current_fen = ?,
               pgn = ?,
               white_time_ms = ?,
               black_time_ms = ?,
               last_move_at = datetime('now'),
               version = version + 1
           WHERE id = ? AND status = 'active'`
        ).run(fenAfter, pgn, whiteTimeMs, blackTimeMs, gameId);
      });
      tx();
    },

    abortGame(gameId) {
      db.prepare(
        `UPDATE games
         SET status = 'aborted',
             result = NULL,
             termination = 'aborted',
             ended_at = datetime('now'),
             version = version + 1
         WHERE id = ? AND status = 'active'`
      ).run(gameId);
    },

    finishGameTransaction({
      gameId,
      result,
      termination,
      isRated,
      category,
      whiteUserId,
      blackUserId,
      calculateElo,
      beforeRatingUpdateHook = null,
    }) {
      const maxAttempts = 5;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          const getRating = db.prepare(
            `SELECT user_id, rating, version FROM ratings WHERE user_id = ? AND category = ?`
          );
          const rW = isRated && whiteUserId ? getRating.get(whiteUserId, category) : null;
          const rB = isRated && blackUserId ? getRating.get(blackUserId, category) : null;

          if (beforeRatingUpdateHook) {
            beforeRatingUpdateHook(attempt);
          }

          const tx = db.transaction(() => {
            const updatedGame = db
              .prepare(
                `UPDATE games
                 SET status = 'finished',
                     result = ?,
                     termination = ?,
                     ended_at = datetime('now'),
                     version = version + 1
                 WHERE id = ? AND status = 'active'`
              )
              // The original games constraint accepts only standard terminations.
              .run(result, ['king_of_the_hill', 'three_check'].includes(termination) ? 'checkmate' : termination, gameId);

            if (updatedGame.changes === 0) {
              return { alreadyFinished: true };
            }
            if (['king_of_the_hill', 'three_check'].includes(termination)) {
              db.prepare('INSERT INTO game_variant_results (game_id, termination) VALUES (?, ?)')
                .run(gameId, termination);
            }

            if (!isRated || !whiteUserId || !blackUserId) {
              return { alreadyFinished: false, ratingChanges: null };
            }

            const { whiteAfter, blackAfter } = calculateElo({
              whiteRating: rW.rating,
              blackRating: rB.rating,
              result,
            });

            // Deadlock avoidance: always update in ascending user_id order
            const updates = [
              {
                userId: whiteUserId,
                before: rW.rating,
                after: whiteAfter,
                version: rW.version,
              },
              {
                userId: blackUserId,
                before: rB.rating,
                after: blackAfter,
                version: rB.version,
              },
            ].sort((a, b) => a.userId - b.userId);

            const updateStmt = db.prepare(
              `UPDATE ratings
               SET rating = ?, version = version + 1, updated_at = datetime('now')
               WHERE user_id = ? AND category = ? AND version = ?`
            );
            const histStmt = db.prepare(
              `INSERT INTO rating_history (user_id, category, rating_before, rating_after, game_id)
               VALUES (?, ?, ?, ?, ?)`
            );

            for (const u of updates) {
              const res = updateStmt.run(u.after, u.userId, category, u.version);
              if (res.changes === 0) {
                const err = new Error('STALE_RATING_VERSION');
                err.code = 'STALE_RATING_VERSION';
                throw err;
              }
            }

            // Always insert 2 rating_history rows (white + black)
            histStmt.run(whiteUserId, category, rW.rating, whiteAfter, gameId);
            histStmt.run(blackUserId, category, rB.rating, blackAfter, gameId);

            return {
              alreadyFinished: false,
              ratingChanges: {
                white: { before: rW.rating, after: whiteAfter },
                black: { before: rB.rating, after: blackAfter },
              },
            };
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
      throw new Error('Failed to finish game after max retries');
    },

    abortStaleBootGames() {
      const res = db
        .prepare(
          `UPDATE games
           SET status = 'aborted',
               result = NULL,
               termination = 'aborted',
               ended_at = datetime('now'),
               version = version + 1
           WHERE status = 'active'
             AND last_move_at < datetime('now', '-10 minutes')`
        )
        .run();
      return res.changes;
    },

    findBootActiveGames() {
      const games = db
        .prepare(
          `SELECT g.*, tc.label AS time_control_label, tc.time_class,
                  tc.base_seconds, tc.increment_seconds
           FROM games g
           JOIN time_controls tc ON tc.id = g.time_control_id
           WHERE g.status = 'active'`
        )
        .all();

      const moveStmt = db.prepare(
        `SELECT ply, san, uci, fen_after, time_spent_ms
         FROM moves
         WHERE game_id = ?
         ORDER BY ply ASC`
      );

      return games.map((g) => ({
        ...g,
        moves: moveStmt.all(g.id),
      }));
    },

    findArchive({ userId, timeClass = null, resultFilter = null, opponent = null, cursorStartedAt = null, cursorId = null, limit = 20 }) {
      const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
      const conditions = [
        `g.status = 'finished'`,
        `(g.white_user_id = ? OR g.black_user_id = ?)`,
      ];
      const params = [userId, userId];

      if (timeClass) {
        conditions.push(`tc.time_class = ?`);
        params.push(timeClass);
      }

      if (resultFilter === 'win') {
        conditions.push(
          `((g.white_user_id = ? AND g.result = '1-0') OR (g.black_user_id = ? AND g.result = '0-1'))`
        );
        params.push(userId, userId);
      } else if (resultFilter === 'loss') {
        conditions.push(
          `((g.white_user_id = ? AND g.result = '0-1') OR (g.black_user_id = ? AND g.result = '1-0'))`
        );
        params.push(userId, userId);
      } else if (resultFilter === 'draw') {
        conditions.push(`g.result = '1/2-1/2'`);
      }

      if (opponent) {
        conditions.push(
          `(
            (g.bot_id IS NOT NULL AND LOWER(b.name) LIKE LOWER(?))
            OR (g.white_user_id = ? AND LOWER(bu.username) LIKE LOWER(?))
            OR (g.black_user_id = ? AND LOWER(wu.username) LIKE LOWER(?))
          )`
        );
        const like = `%${opponent}%`;
        params.push(like, userId, like, userId, like);
      }

      if (cursorStartedAt && cursorId) {
        conditions.push(`(g.started_at < ? OR (g.started_at = ? AND g.id < ?))`);
        params.push(cursorStartedAt, cursorStartedAt, Number(cursorId));
      }

      const sql = `
        SELECT
          g.id,
          g.started_at,
          g.ended_at,
          g.is_rated,
          g.result,
          COALESCE(gvr.termination, g.termination) AS termination,
          g.variant,
          g.pgn,
          tc.label AS time_control_label,
          tc.time_class,
          rw.rating AS white_rating,
          rb.rating AS black_rating,
          wu.username AS white_username,
          bu.username AS black_username,
          wu.avatar_url AS white_avatar_url,
          bu.avatar_url AS black_avatar_url,
          wu.country_code AS white_country_code,
          bu.country_code AS black_country_code,
          b.name AS bot_name,
          b.elo AS bot_elo,
          gr.white_accuracy,
          gr.black_accuracy,
          (
            SELECT GROUP_CONCAT(san, ' ')
            FROM (
              SELECT m.san FROM moves m WHERE m.game_id = g.id AND m.ply <= 6 ORDER BY m.ply ASC
            )
          ) AS opening_moves,
          CASE WHEN g.white_user_id = ? THEN 'white' ELSE 'black' END AS user_color,
          CASE
            WHEN g.result = '1/2-1/2' THEN 'draw'
            WHEN (g.white_user_id = ? AND g.result = '1-0') OR (g.black_user_id = ? AND g.result = '0-1') THEN 'win'
            ELSE 'loss'
          END AS user_result,
          CASE
            WHEN g.bot_id IS NOT NULL THEN 'bot'
            ELSE 'human'
          END AS opponent_type,
          CASE
            WHEN g.bot_id IS NOT NULL THEN b.name
            WHEN g.white_user_id = ? THEN bu.username
            ELSE wu.username
          END AS opponent_name,
          CASE
            WHEN g.bot_id IS NOT NULL THEN b.elo
            ELSE NULL
          END AS opponent_bot_elo,
          (SELECT COUNT(*) FROM moves m WHERE m.game_id = g.id) AS ply_count
        FROM games g
        LEFT JOIN game_variant_results gvr ON gvr.game_id = g.id
        JOIN time_controls tc ON tc.id = g.time_control_id
        LEFT JOIN users wu ON wu.id = g.white_user_id
        LEFT JOIN users bu ON bu.id = g.black_user_id
        LEFT JOIN bots b ON b.id = g.bot_id
        LEFT JOIN ratings rw ON rw.user_id = g.white_user_id AND rw.category = tc.time_class
        LEFT JOIN ratings rb ON rb.user_id = g.black_user_id AND rb.category = tc.time_class
        LEFT JOIN game_reviews gr ON gr.game_id = g.id
        WHERE ${conditions.join(' AND ')}
        ORDER BY g.started_at DESC, g.id DESC
        LIMIT ?
      `;

      const rows = db.prepare(sql).all(userId, userId, userId, userId, ...params, safeLimit + 1);
      const hasMore = rows.length > safeLimit;
      const items = hasMore ? rows.slice(0, safeLimit) : rows;
      const last = items[items.length - 1];
      const nextCursor = hasMore && last ? `${last.started_at}|${last.id}` : null;

      return { items, nextCursor };
    },
  };
}
