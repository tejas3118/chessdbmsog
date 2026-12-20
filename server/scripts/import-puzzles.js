import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from '../src/db/connection.js';
import { validatePuzzleData } from '../src/utils/puzzleValidation.js';

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function isValidPuzzleLine(fen, movesStr) {
  try {
    const chess = new Chess(fen);
    const tokens = movesStr.trim().split(/\s+/);
    if (tokens.length < 2) return false;
    for (const uci of tokens) {
      const m = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!m) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function importPuzzlesFromCsv(db, csvPath, limit = 20000) {
  const rl = readline.createInterface({
    input: fs.createReadStream(csvPath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });

  const insertPuzzle = db.prepare(`
    INSERT OR IGNORE INTO puzzles (id, fen, moves_uci, rating, rating_deviation, popularity, nb_plays, daily_date)
    VALUES (?, ?, ?, ?, ?, ?, ?, NULL)
  `);
  const insertTheme = db.prepare(`INSERT OR IGNORE INTO themes (name) VALUES (?)`);
  const selectTheme = db.prepare(`SELECT id FROM themes WHERE name = ?`);
  const insertPuzzleTheme = db.prepare(`
    INSERT OR IGNORE INTO puzzle_themes (puzzle_id, theme_id) VALUES (?, ?)
  `);

  let isHeader = true;
  let colIdx = {};
  let imported = 0;
  let skipped = 0;
  let batch = [];

  const flushBatch = db.transaction((rows) => {
    for (const r of rows) {
      const res = insertPuzzle.run(
        r.id,
        r.fen,
        r.moves,
        r.rating,
        r.rd,
        r.popularity,
        r.nbPlays
      );
      if (res.changes > 0) imported++;
      for (const t of r.themes) {
        insertTheme.run(t);
        const themeRow = selectTheme.get(t);
        insertPuzzleTheme.run(r.id, themeRow.id);
      }
    }
  });

  let processed = 0;
  for await (const line of rl) {
    if (!line.trim()) continue;
    const cols = parseCsvLine(line);
    if (isHeader) {
      isHeader = false;
      cols.forEach((name, idx) => {
        colIdx[name.trim()] = idx;
      });
      continue;
    }

    if (processed >= limit) break;

    const id = cols[colIdx.PuzzleId]?.trim();
    const fen = cols[colIdx.FEN]?.trim();
    const moves = cols[colIdx.Moves]?.trim();
    const rating = Number(cols[colIdx.Rating]);
    const rd = Number(cols[colIdx.RatingDeviation]);
    const popularity = Number(cols[colIdx.Popularity]);
    const nbPlays = Number(cols[colIdx.NbPlays] || 0);
    const themesRaw = cols[colIdx.Themes]?.trim() || '';

    if (!id || !fen || !moves || Number.isNaN(rating) || popularity < 90) {
      skipped++;
      continue;
    }

    const themes = themesRaw ? themesRaw.split(/\s+/).filter(Boolean) : [];
    const check = validatePuzzleData({ fen, moves_uci: moves, themes });
    if (!check.valid) {
      skipped++;
      continue;
    }

    batch.push({ id, fen, moves, rating, rd: rd || 75, popularity, nbPlays, themes });
    processed++;

    if (batch.length >= 500) {
      flushBatch(batch);
      batch = [];
    }
  }

  if (batch.length > 0) {
    flushBatch(batch);
  }

  return { imported, skipped, processed };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const csvArg = process.argv[2];
  const limitArg = process.argv[3] ? Number(process.argv[3]) : 20000;
  if (!csvArg) {
    console.error('Usage: node scripts/import-puzzles.js <csvPath> [limit=20000]');
    process.exit(1);
  }
  const db = await getDb();
  try {
    const stats = await importPuzzlesFromCsv(db, path.resolve(csvArg), limitArg);
    console.log(
      `Puzzle import complete: imported=${stats.imported}, processed=${stats.processed}, skipped=${stats.skipped}`
    );
  } finally {
    closeDb();
  }
}
