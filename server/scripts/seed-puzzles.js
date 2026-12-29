import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from '../src/db/connection.js';

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const seedPath = path.resolve(__dirname, '../../seed/puzzles.csv');
  const lines = fs.readFileSync(seedPath, 'utf8').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) {
    console.log('Seeded 0 puzzles.');
    return;
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));

  const db = await getDb();
  const upsert = db.prepare(`
    INSERT INTO puzzles (id, fen, moves_uci, rating, rating_deviation, popularity, nb_plays, daily_date, game_url, opening_tags)
    VALUES (@id, @fen, @moves_uci, @rating, @rating_deviation, @popularity, @nb_plays, @daily_date, @game_url, @opening_tags)
    ON CONFLICT(id) DO UPDATE SET
      fen = excluded.fen,
      moves_uci = excluded.moves_uci,
      rating = excluded.rating,
      rating_deviation = excluded.rating_deviation,
      popularity = excluded.popularity,
      nb_plays = excluded.nb_plays,
      daily_date = COALESCE(excluded.daily_date, puzzles.daily_date),
      game_url = excluded.game_url,
      opening_tags = excluded.opening_tags
  `);
  const insertTheme = db.prepare('INSERT OR IGNORE INTO themes (name) VALUES (?)');
  const getThemeId = db.prepare('SELECT id FROM themes WHERE name = ?');
  const clearThemes = db.prepare('DELETE FROM puzzle_themes WHERE puzzle_id = ?');
  const linkTheme = db.prepare('INSERT OR IGNORE INTO puzzle_themes (puzzle_id, theme_id) VALUES (?, ?)');

  let count = 0;
  const tx = db.transaction(() => {
    for (let i = 1; i < lines.length; i += 1) {
      const r = parseCsvLine(lines[i]);
      const get = (name) => String(r[idx[name]] ?? '').trim();
      const id = get('PuzzleId');
      if (!id) continue;

      const dailyRaw = get('DailyDate');
      let dailyDate = null;
      if (dailyRaw) {
        const ms = Number(dailyRaw);
        const d = Number.isFinite(ms) ? new Date(ms) : new Date(dailyRaw);
        if (!Number.isNaN(d.getTime())) dailyDate = d.toISOString().slice(0, 10);
      }

      const themes = get('Themes') ? get('Themes').split(/\s+/) : [];
      const openingTags = get('OpeningTags') ? get('OpeningTags').split(/\s+/) : [];

      upsert.run({
        id,
        fen: get('FEN'),
        moves_uci: get('Moves'),
        rating: Math.trunc(Number(get('Rating'))),
        rating_deviation: Number(get('RatingDeviation')),
        popularity: Math.trunc(Number(get('Popularity'))),
        nb_plays: Math.trunc(Number(get('NbPlays'))),
        daily_date: dailyDate,
        game_url: get('GameUrl') || null,
        opening_tags: JSON.stringify(openingTags),
      });

      clearThemes.run(id);
      for (const t of themes) {
        insertTheme.run(t);
        const row = getThemeId.get(t);
        if (row) linkTheme.run(id, row.id);
      }
      count += 1;
    }
  });

  tx();
  closeDb();
  console.log(`Seeded ${count} puzzles from ${seedPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
