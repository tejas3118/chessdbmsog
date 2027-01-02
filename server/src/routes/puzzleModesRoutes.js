import { Router } from 'express';

function seededRand(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function serialize(p) {
  return {
    id: p.id,
    fen: p.fen,
    moves: p.moves_uci.split(' '),
    rating: p.rating,
    ratingDeviation: p.rating_deviation,
    popularity: p.popularity,
    nbPlays: p.nb_plays,
  };
}

const DAILY_THEMES = [
  ['mate', 'mateIn1', 'mateIn2', 'mateIn3', 'backRankMate', 'smotheredMate'],
  ['fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck'],
  ['endgame', 'pawnEndgame', 'rookEndgame', 'queenEndgame', 'bishopEndgame'],
  ['sacrifice', 'deflection', 'attraction', 'clearance', 'interference'],
  ['hangingPiece', 'trappedPiece', 'quietMove', 'zugzwang', 'promotion'],
];

export function createPuzzleModesRoutes({ db, authMiddleware }) {
  const router = Router();

  // 0. Mark puzzle seen (unique per user + puzzle)
  router.post('/seen', authMiddleware.requireAuth, (req, res) => {
    const puzzleId = String(req.body?.puzzleId || '');
    const mode = String(req.body?.mode || 'levels');
    const result = req.body?.result ? String(req.body.result) : null;
    if (!puzzleId) return res.status(400).json({ error: { message: 'Missing puzzleId' } });
    db.prepare(
      `INSERT INTO puzzle_seen (user_id, puzzle_id, mode, result, seen_date)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, puzzle_id) DO UPDATE SET
         result = COALESCE(excluded.result, puzzle_seen.result),
         seen_date = datetime('now')`
    ).run(req.user.id, puzzleId, mode, result);
    res.json({ ok: true });
  });

  // 1. Levels (Candy Crush map: 50 levels, 5 puzzles each, 400 -> 2900)
  router.get('/levels', authMiddleware.optionalAuth, (req, res) => {
    const userId = req.user?.id ?? null;
    const rows = userId
      ? db
          .prepare('SELECT level, puzzle_index, solved, stars FROM puzzle_level_progress WHERE user_id = ?')
          .all(userId)
      : [];

    const byLevel = new Map();
    for (const r of rows) {
      if (!byLevel.has(r.level)) byLevel.set(r.level, []);
      byLevel.get(r.level).push(r);
    }

    let highestCompleted = 0;
    const levels = [];
    for (let lvl = 1; lvl <= 50; lvl += 1) {
      const items = byLevel.get(lvl) || [];
      const solvedCount = items.filter((i) => i.solved === 1).length;
      const completed = solvedCount >= 5;
      if (completed && lvl === highestCompleted + 1) highestCompleted = lvl;
      const minStars = completed ? Math.min(...items.map((i) => i.stars || 1)) : 0;
      const targetRating = Math.round(400 + ((lvl - 1) / 49) * 2500);
      levels.push({
        level: lvl,
        targetRating,
        solvedCount,
        completed,
        stars: minStars,
        unlocked: lvl === 1 || lvl <= highestCompleted + 1,
      });
    }
    res.json({ levels });
  });

  router.get('/levels/:level', authMiddleware.optionalAuth, (req, res) => {
    const level = Math.max(1, Math.min(50, Number(req.params.level) || 1));
    const targetRating = Math.round(400 + ((level - 1) / 49) * 2500);
    const low = targetRating - 150;
    const high = targetRating + 150;

    let candidates = db
      .prepare(
        `SELECT * FROM puzzles
         WHERE rating BETWEEN ? AND ? AND rating_deviation <= 90
         ORDER BY id LIMIT 200`
      )
      .all(low, high);

    if (candidates.length < 5) {
      candidates = db
        .prepare(
          `SELECT * FROM puzzles
           ORDER BY ABS(rating - ?) ASC, rating_deviation ASC, id ASC
           LIMIT 40`
        )
        .all(targetRating);
    }

    const rng = seededRand(`level-${level}`);
    const picked = [];
    const used = new Set();
    while (picked.length < 5 && used.size < candidates.length) {
      const idx = Math.floor(rng() * candidates.length);
      if (!used.has(idx)) {
        used.add(idx);
        picked.push(serialize(candidates[idx]));
      }
    }

    const userId = req.user?.id ?? null;
    const progress = userId
      ? db
          .prepare(
            `SELECT puzzle_index, solved, stars
             FROM puzzle_level_progress
             WHERE user_id = ? AND level = ?
             ORDER BY puzzle_index ASC`
          )
          .all(userId, level)
      : [];

    res.json({ level, targetRating, puzzles: picked, progress });
  });

  router.post('/levels/:level/progress', authMiddleware.requireAuth, (req, res) => {
    const level = Number(req.params.level);
    const puzzleIndex = Number(req.body?.puzzleIndex);
    if (!Number.isInteger(level) || level < 1 || level > 50) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'level must be an integer between 1 and 50.' },
      });
    }
    if (!Number.isInteger(puzzleIndex) || puzzleIndex < 0 || puzzleIndex > 4) {
      return res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'puzzleIndex must be an integer between 0 and 4.' },
      });
    }

    const solved = req.body?.solved ? 1 : 0;
    const rawStars = Number(req.body?.stars ?? (solved ? 1 : 0));
    const stars = solved ? Math.max(1, Math.min(3, Math.trunc(Number.isFinite(rawStars) ? rawStars : 1))) : 0;

    db.prepare(
      `INSERT INTO puzzle_level_progress (user_id, level, puzzle_index, solved, stars, updated_at)
       VALUES (?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, level, puzzle_index) DO UPDATE SET
         solved = MAX(puzzle_level_progress.solved, excluded.solved),
         stars = MAX(puzzle_level_progress.stars, excluded.stars),
         updated_at = datetime('now')`
    ).run(req.user.id, level, puzzleIndex, solved, stars);

    const progress = db
      .prepare(
        `SELECT puzzle_index, solved, stars
         FROM puzzle_level_progress
         WHERE user_id = ? AND level = ?
         ORDER BY puzzle_index ASC`
      )
      .all(req.user.id, level);
    const solvedCount = progress.filter((p) => p.solved === 1).length;
    const completed = solvedCount >= 5;

    return res.json({
      ok: true,
      level,
      puzzleIndex,
      solved,
      stars,
      solvedCount,
      completed,
      progress,
    });
  });

  // 2. Daily Puzzle Set (5 puzzles, different themes, seeded by UTC date)
  router.get('/daily-set', authMiddleware.optionalAuth, (req, res) => {
    const dateStr = req.query.date ? String(req.query.date) : new Date().toISOString().slice(0, 10);
    const rng = seededRand(`daily-${dateStr}`);
    const picked = [];
    const usedIds = new Set();

    for (let i = 0; i < 5; i += 1) {
      const themeGroup = DAILY_THEMES[i];
      const placeholders = themeGroup.map(() => '?').join(',');
      const rows = db
        .prepare(
          `SELECT DISTINCT p.* FROM puzzles p
           JOIN puzzle_themes pt ON pt.puzzle_id = p.id
           JOIN themes t ON t.id = pt.theme_id
           WHERE t.name IN (${placeholders})
           ORDER BY p.id LIMIT 150`
        )
        .all(...themeGroup);

      const pool = rows.filter((r) => !usedIds.has(r.id));
      if (pool.length > 0) {
        const chosen = pool[Math.floor(rng() * pool.length)];
        usedIds.add(chosen.id);
        picked.push({ ...serialize(chosen), themeGroup: themeGroup[0] });
      }
    }

    if (picked.length < 5) {
      const fallback = db.prepare('SELECT * FROM puzzles ORDER BY id LIMIT 50').all();
      for (const r of fallback) {
        if (picked.length >= 5) break;
        if (!usedIds.has(r.id)) {
          usedIds.add(r.id);
          picked.push({ ...serialize(r), themeGroup: 'tactic' });
        }
      }
    }

    const userId = req.user?.id ?? null;
    const progress = userId
      ? db
          .prepare('SELECT puzzle_index, solved FROM daily_puzzle_progress WHERE user_id = ? AND date_str = ?')
          .all(userId, dateStr)
      : [];

    res.json({ date: dateStr, puzzles: picked, progress });
  });

  router.post('/daily-set/progress', authMiddleware.requireAuth, (req, res) => {
    const dateStr = String(req.body?.date || new Date().toISOString().slice(0, 10));
    const puzzleIndex = Number(req.body?.puzzleIndex ?? 0);
    const solved = req.body?.solved ? 1 : 0;

    db.prepare(
      `INSERT INTO daily_puzzle_progress (user_id, date_str, puzzle_index, solved, updated_at)
       VALUES (?, ?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, date_str, puzzle_index) DO UPDATE SET
         solved = MAX(daily_puzzle_progress.solved, excluded.solved),
         updated_at = datetime('now')`
    ).run(req.user.id, dateStr, puzzleIndex, solved);

    res.json({ ok: true });
  });

  // 3. Puzzle Rush (1m, 3m, 5m, survival)
  router.get('/rush/start', authMiddleware.optionalAuth, (req, res) => {
    const mode = String(req.query.mode || '3m');
    const bands = [
      [0, 999, 12],
      [1000, 1399, 12],
      [1400, 1799, 12],
      [1800, 2199, 12],
      [2200, 3500, 12],
    ];
    const puzzles = [];
    const seen = new Set();
    const seenExclude = req.user?.id
      ? 'AND NOT EXISTS (SELECT 1 FROM puzzle_seen ps WHERE ps.puzzle_id = puzzles.id AND ps.user_id = ?)'
      : '';
    for (const [lo, hi, limit] of bands) {
      const rows = req.user?.id
        ? db
            .prepare(`SELECT * FROM puzzles WHERE rating BETWEEN ? AND ? ${seenExclude} ORDER BY RANDOM() LIMIT ?`)
            .all(lo, hi, req.user.id, limit)
        : db
            .prepare('SELECT * FROM puzzles WHERE rating BETWEEN ? AND ? ORDER BY RANDOM() LIMIT ?')
            .all(lo, hi, limit);
      for (const r of rows) {
        if (!seen.has(r.id)) {
          seen.add(r.id);
          puzzles.push(serialize(r));
        }
      }
    }

    let bestScore = 0;
    if (req.user?.id) {
      const row = db
        .prepare('SELECT best_score FROM puzzle_rush_scores WHERE user_id = ? AND mode = ?')
        .get(req.user.id, mode);
      bestScore = row?.best_score ?? 0;
    }
    res.json({ mode, bestScore, puzzles });
  });

  router.post('/rush/score', authMiddleware.requireAuth, (req, res) => {
    const mode = String(req.body?.mode || '3m');
    const score = Math.max(0, Math.trunc(Number(req.body?.score ?? 0)));

    db.prepare(
      `INSERT INTO puzzle_rush_scores (user_id, mode, best_score, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(user_id, mode) DO UPDATE SET
         best_score = MAX(puzzle_rush_scores.best_score, excluded.best_score),
         updated_at = datetime('now')`
    ).run(req.user.id, mode, score);

    const row = db
      .prepare('SELECT best_score FROM puzzle_rush_scores WHERE user_id = ? AND mode = ?')
      .get(req.user.id, mode);
    res.json({ mode, bestScore: row?.best_score ?? score });
  });

  // 4. Custom Puzzles (themes from DB + user success % + rating range + include filter)
  router.get('/themes', authMiddleware.optionalAuth, (req, res) => {
    const rows = db.prepare('SELECT id, name FROM themes ORDER BY name ASC').all();
    const statsByTheme = new Map();
    if (req.user?.id) {
      const statRows = db
        .prepare(
          `SELECT pt.theme_id,
                  COUNT(*) AS total,
                  SUM(CASE WHEN pa.solved = 1 THEN 1 ELSE 0 END) AS solved
           FROM puzzle_attempts pa
           JOIN puzzle_themes pt ON pt.puzzle_id = pa.puzzle_id
           WHERE pa.user_id = ?
           GROUP BY pt.theme_id`
        )
        .all(req.user.id);
      for (const s of statRows) {
        statsByTheme.set(s.theme_id, s.total > 0 ? Math.round((s.solved / s.total) * 100) : null);
      }
    }
    res.json({
      themes: rows.map((r) => ({
        name: r.name,
        successPct: statsByTheme.has(r.id) ? statsByTheme.get(r.id) : null,
      })),
    });
  });

  router.get('/custom', authMiddleware.optionalAuth, (req, res) => {
    const minRating = Number(req.query.minRating ?? 400);
    const maxRating = Number(req.query.maxRating ?? 2900);
    const include = String(req.query.include || 'all').toLowerCase();
    const themesParam = String(req.query.themes || '').trim();
    const themes = themesParam ? themesParam.split(',').map((t) => t.trim()).filter(Boolean) : [];

    const params = [minRating, maxRating];
    let joinSql = '';
    let whereExtra = '';

    if (themes.length > 0) {
      const placeholders = themes.map(() => '?').join(',');
      joinSql = 'JOIN puzzle_themes pt ON pt.puzzle_id = p.id JOIN themes t ON t.id = pt.theme_id';
      whereExtra += ` AND t.name IN (${placeholders})`;
      params.push(...themes);
    }

    if (req.user?.id && include !== 'failed') {
      whereExtra += ` AND NOT EXISTS (SELECT 1 FROM puzzle_seen ps WHERE ps.puzzle_id = p.id AND ps.user_id = ?)`;
      params.push(req.user.id);
    }
    if (req.user?.id && include === 'unsolved') {
      whereExtra += ` AND NOT EXISTS (SELECT 1 FROM puzzle_attempts pa WHERE pa.puzzle_id = p.id AND pa.user_id = ? AND pa.solved = 1)`;
      params.push(req.user.id);
    } else if (req.user?.id && include === 'failed') {
      whereExtra += ` AND EXISTS (SELECT 1 FROM puzzle_attempts pa WHERE pa.puzzle_id = p.id AND pa.user_id = ? AND pa.solved = 0)`;
      params.push(req.user.id);
    }

    const rows = db
      .prepare(
        `SELECT DISTINCT p.* FROM puzzles p
         ${joinSql}
         WHERE p.rating BETWEEN ? AND ? ${whereExtra}
         ORDER BY RANDOM() LIMIT 25`
      )
      .all(...params);
    res.json({ puzzles: rows.map(serialize) });
  });

  router.post('/custom/attempt', authMiddleware.requireAuth, (req, res) => {
    const puzzleId = String(req.body?.puzzleId || '');
    const solved = req.body?.solved ? 1 : 0;
    if (!puzzleId) return res.status(400).json({ error: { message: 'Missing puzzleId' } });
    const row = db
      .prepare("SELECT rating FROM ratings WHERE user_id = ? AND category = 'puzzle'")
      .get(req.user.id);
    const r = row?.rating ?? 1200;
    db.prepare(
      `INSERT INTO puzzle_attempts (user_id, puzzle_id, solved, used_hint, time_ms, rating_before, rating_after)
       VALUES (?, ?, ?, 0, 0, ?, ?)`
    ).run(req.user.id, puzzleId, solved, r, r);
    res.json({ ok: true });
  });

  return router;
}
