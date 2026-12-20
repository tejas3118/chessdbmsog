import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from '../src/db/connection.js';

export function assignDailyPuzzles(db, days = 60, startDate = new Date()) {
  const tx = db.transaction(() => {
    const candidates = db
      .prepare(
        `SELECT id FROM puzzles
         WHERE daily_date IS NULL
           AND rating BETWEEN 1400 AND 2000
         ORDER BY popularity DESC, nb_plays DESC`
      )
      .all();

    const fallback =
      candidates.length >= days
        ? candidates
        : [
            ...candidates,
            ...db
              .prepare(
                `SELECT id FROM puzzles
                 WHERE daily_date IS NULL
                   AND (rating < 1400 OR rating > 2000)
                 ORDER BY popularity DESC`
              )
              .all(),
          ];

    const checkDate = db.prepare(`SELECT id FROM puzzles WHERE daily_date = ?`);
    const updateDate = db.prepare(`UPDATE puzzles SET daily_date = ? WHERE id = ?`);

    let assigned = 0;
    let candIdx = 0;

    for (let d = 0; d < days && candIdx < fallback.length; d++) {
      const dt = new Date(startDate);
      dt.setUTCDate(dt.getUTCDate() + d);
      const dateStr = dt.toISOString().slice(0, 10);

      if (checkDate.get(dateStr)) continue;
      updateDate.run(dateStr, fallback[candIdx].id);
      candIdx++;
      assigned++;
    }

    return assigned;
  });

  return tx();
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const db = await getDb();
  try {
    const assigned = assignDailyPuzzles(db, 60);
    console.log(`Assigned daily_date to ${assigned} puzzles.`);
  } finally {
    closeDb();
  }
}
