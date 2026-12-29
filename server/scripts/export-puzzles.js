import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from '../src/db/connection.js';

function csvEscape(val) {
  const s = String(val ?? '');
  return /[,"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const outPath = path.resolve(__dirname, '../../seed/puzzles.csv');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const db = await getDb();
  const puzzles = db
    .prepare(
      `SELECT id, fen, moves_uci, rating, rating_deviation, popularity, nb_plays, daily_date, game_url, opening_tags
       FROM puzzles ORDER BY id`
    )
    .all();

  const themeRows = db
    .prepare(
      `SELECT pt.puzzle_id, t.name
       FROM puzzle_themes pt
       JOIN themes t ON t.id = pt.theme_id`
    )
    .all();

  const themesByPuzzle = new Map();
  for (const row of themeRows) {
    if (!themesByPuzzle.has(row.puzzle_id)) themesByPuzzle.set(row.puzzle_id, []);
    themesByPuzzle.get(row.puzzle_id).push(row.name);
  }

  const lines = [
    'PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags,DailyDate',
  ];

  for (const p of puzzles) {
    const themes = (themesByPuzzle.get(p.id) || []).join(' ');
    let openingTags = '';
    try {
      const arr = JSON.parse(p.opening_tags || '[]');
      if (Array.isArray(arr)) openingTags = arr.join(' ');
    } catch {
      openingTags = '';
    }
    const dailyMs = p.daily_date ? Date.parse(`${p.daily_date}T00:00:00Z`) : '';

    lines.push(
      [
        p.id,
        p.fen,
        p.moves_uci,
        p.rating,
        p.rating_deviation,
        p.popularity,
        p.nb_plays,
        themes,
        p.game_url || '',
        openingTags,
        Number.isFinite(dailyMs) ? dailyMs : '',
      ]
        .map(csvEscape)
        .join(',')
    );
  }

  fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
  closeDb();
  console.log(`Exported ${puzzles.length} puzzles to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
