import { Router } from 'express';

export function createOpeningRoutes({ db }) {
  const router = Router();

  router.get('/families', (req, res) => {
    const q = String(req.query.q || '').trim();
    const popularOrder = `CASE
      WHEN family LIKE '%Italian Game%' THEN 1
      WHEN family LIKE '%Ruy Lopez%' THEN 2
      WHEN family LIKE '%Sicilian%' THEN 3
      WHEN family LIKE '%French%' THEN 4
      WHEN family LIKE '%Caro-Kann%' THEN 5
      WHEN family LIKE '%Queen''s Gambit%' THEN 6
      WHEN family LIKE '%London%' THEN 7
      WHEN family LIKE '%King''s Indian%' THEN 8
      ELSE 99
    END`;
    const rows = q
      ? db
          .prepare(
            `SELECT family, COUNT(*) AS count, MIN(eco) AS min_eco
             FROM openings
             WHERE family LIKE ? OR name LIKE ? OR eco LIKE ?
             GROUP BY family
             ORDER BY ${popularOrder} ASC, min_eco ASC, family ASC
             LIMIT 200`
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`)
      : db
          .prepare(
            `SELECT family, COUNT(*) AS count, MIN(eco) AS min_eco
             FROM openings
             GROUP BY family
             ORDER BY ${popularOrder} ASC, min_eco ASC, family ASC
             LIMIT 200`
          )
          .all();
    res.json({ families: rows });
  });

  router.get('/', (req, res) => {
    const family = String(req.query.family || '').trim();
    const q = String(req.query.q || '').trim();
    let rows;
    if (family) {
      rows = db
        .prepare('SELECT id, eco, family, name, pgn, uci, final_fen FROM openings WHERE family = ? ORDER BY eco ASC, name ASC')
        .all(family);
    } else if (q) {
      rows = db
        .prepare('SELECT id, eco, family, name, pgn, uci, final_fen FROM openings WHERE name LIKE ? OR eco LIKE ? ORDER BY eco ASC LIMIT 100')
        .all(`%${q}%`, `%${q}%`);
    } else {
      rows = db
        .prepare('SELECT id, eco, family, name, pgn, uci, final_fen FROM openings ORDER BY eco ASC LIMIT 50')
        .all();
    }
    res.json({ openings: rows });
  });

  router.get('/branches', (req, res) => {
    const prefix = String(req.query.uciPrefix || '').trim();
    const rows = prefix
      ? db
          .prepare('SELECT id, eco, name, uci FROM openings WHERE uci LIKE ? AND uci != ? ORDER BY LENGTH(uci) ASC LIMIT 12')
          .all(`${prefix} %`, prefix)
      : db
          .prepare('SELECT id, eco, name, uci FROM openings ORDER BY LENGTH(uci) ASC, eco ASC LIMIT 12')
          .all();
    res.json({ branches: rows });
  });

  return router;
}
