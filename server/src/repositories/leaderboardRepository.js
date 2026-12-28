export function createLeaderboardRepository(db) {
  return {
    getLeaderboard({ category = 'rapid', scope = 'global', country = null, q = null, viewerUserId = null, limit = 50 }) {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);

      let whereScope = '';
      const params = [category];

      if (scope === 'country' && country) {
        whereScope = 'AND UPPER(u.country_code) = UPPER(?)';
        params.push(country);
      } else if (scope === 'friends' && viewerUserId) {
        whereScope = `AND (
          u.id = ?
          OR EXISTS (
            SELECT 1 FROM friendships f
            WHERE f.status = 'accepted'
              AND (
                (f.requester_id = ? AND f.addressee_id = u.id)
                OR (f.addressee_id = ? AND f.requester_id = u.id)
              )
          )
        )`;
        params.push(viewerUserId, viewerUserId, viewerUserId);
      }

      const baseCte = `
        WITH Scoped AS (
          SELECT
            vl.category,
            vl.user_id,
            vl.username,
            vl.display_name,
            vl.title,
            vl.rating,
            u.country_code,
            u.avatar_url,
            RANK() OVER (ORDER BY vl.rating DESC) AS rank,
            COALESCE(gs.wins, 0) AS wins,
            COALESCE(gs.draws, 0) AS draws,
            COALESCE(gs.losses, 0) AS losses,
            COALESCE(gs.total, 0) AS total_games
          FROM v_leaderboard vl
          JOIN users u ON u.id = vl.user_id
          LEFT JOIN v_user_game_stats gs
            ON gs.user_id = vl.user_id AND gs.time_class = vl.category
          WHERE vl.category = ?
          ${whereScope}
        )
      `;

      const searchFilter = q && q.trim()
        ? `WHERE LOWER(username) LIKE LOWER(?) OR LOWER(COALESCE(display_name, '')) LIKE LOWER(?)`
        : '';
      const searchParams = q && q.trim() ? [`%${q.trim()}%`, `%${q.trim()}%`] : [];

      const rows = db
        .prepare(`${baseCte} SELECT * FROM Scoped ${searchFilter} ORDER BY rank ASC, username ASC LIMIT ?`)
        .all(...params, ...searchParams, safeLimit);

      let myRank = null;
      if (viewerUserId) {
        myRank = db
          .prepare(`${baseCte} SELECT * FROM Scoped WHERE user_id = ?`)
          .get(...params, viewerUserId) || null;
      }

      return { rows, myRank };
    },
  };
}
