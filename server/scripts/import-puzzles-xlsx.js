import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';
import { Chess } from 'chess.js';
import { getDb, closeDb } from '../src/db/connection.js';

const REQUIRED_HEADERS = [
  'PuzzleId',
  'FEN',
  'Moves',
  'Rating',
  'RatingDeviation',
  'Popularity',
  'NbPlays',
  'Themes',
  'GameUrl',
  'OpeningTags',
  'DailyDate',
];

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

function parseDailyDate(raw) {
  if (raw === undefined || raw === null) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return raw.toISOString().slice(0, 10);
  }
  const str = String(raw).trim();
  if (!str) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const num = Number(str);
  if (Number.isFinite(num)) {
    if (num > 1e10) {
      const d = new Date(num);
      return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
    }
    // Excel serial date
    const d = new Date(Math.round((num - 25569) * 86400 * 1000));
    return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function validateAndReplayMoves(fen, moves) {
  try {
    const chess = new Chess(fen);
    for (const uci of moves) {
      const from = uci.slice(0, 2);
      const to = uci.slice(2, 4);
      const promotion = uci.length > 4 ? uci.slice(4) : undefined;
      const m = chess.move({ from, to, promotion });
      if (!m) return `Illegal move: ${uci}`;
    }
    return null;
  } catch (err) {
    return err.message || 'Invalid FEN';
  }
}

function parseArgs() {
  const idx = process.argv.indexOf('--file');
  if (idx !== -1 && process.argv[idx + 1]) {
    return path.resolve(process.argv[idx + 1]);
  }
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(__dirname, '../data/lichess_sample_100.csv.xlsx');
}

async function main() {
  const filePath = parseArgs();
  const wb = XLSX.readFile(filePath, { cellDates: true });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  let rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  if (rows.length === 0) {
    console.error('Empty worksheet.');
    process.exit(1);
  }

  // If each row is one comma-joined string in column A, parse as CSV
  const isSingleColCsv =
    rows[0].length === 1 ||
    (typeof rows[0][0] === 'string' && rows[0][0].includes(',') && rows[0].slice(1).every((c) => c === ''));
  if (isSingleColCsv) {
    rows = rows
      .filter((r) => String(r[0] ?? '').trim() !== '')
      .map((r) => parseCsvLine(String(r[0])));
  }

  const headers = rows[0].map((h) => String(h).trim());
  const colIdx = {};
  for (const h of REQUIRED_HEADERS) {
    const idx = headers.indexOf(h);
    if (idx === -1) {
      console.error(`Missing required header: ${h}`);
      process.exit(1);
    }
    colIdx[h] = idx;
  }

  const db = await getDb();
  const checkExisting = db.prepare('SELECT id FROM puzzles WHERE id = ?');
  const upsertPuzzle = db.prepare(`
    INSERT INTO puzzles (id, fen, moves_uci, rating, rating_deviation, popularity, nb_plays, daily_date, game_url, opening_tags)
    VALUES (@id, @fen, @moves_uci, @rating, @rating_deviation, @popularity, @nb_plays, @daily_date, @game_url, @opening_tags)
    ON CONFLICT(id) DO UPDATE SET
      fen = excluded.fen,
      moves_uci = excluded.moves_uci,
      rating = excluded.rating,
      rating_deviation = excluded.rating_deviation,
      popularity = excluded.popularity,
      nb_plays = excluded.nb_plays,
      daily_date = excluded.daily_date,
      game_url = excluded.game_url,
      opening_tags = excluded.opening_tags
  `);
  const insertTheme = db.prepare('INSERT OR IGNORE INTO themes (name) VALUES (?)');
  const getThemeId = db.prepare('SELECT id FROM themes WHERE name = ?');
  const clearThemes = db.prepare('DELETE FROM puzzle_themes WHERE puzzle_id = ?');
  const linkTheme = db.prepare('INSERT OR IGNORE INTO puzzle_themes (puzzle_id, theme_id) VALUES (?, ?)');

  let inserted = 0;
  let updated = 0;
  let skipped = 0;

  const tx = db.transaction(() => {
    for (let i = 1; i < rows.length; i += 1) {
      const r = rows[i];
      const rowNum = i + 1;
      const get = (name) => String(r[colIdx[name]] ?? '').trim();

      const id = get('PuzzleId');
      if (!/^[A-Za-z0-9]{5}$/.test(id)) {
        console.log(`Skipped row ${rowNum} (${id || 'empty'}): Invalid PuzzleId`);
        skipped += 1;
        continue;
      }

      const fen = get('FEN');
      const movesStr = get('Moves');
      const moves = movesStr ? movesStr.split(/\s+/) : [];
      if (!fen || moves.length < 2) {
        console.log(`Skipped row ${rowNum} (${id}): Missing FEN or fewer than 2 moves`);
        skipped += 1;
        continue;
      }

      const rating = Number(get('Rating'));
      const ratingDev = Number(get('RatingDeviation'));
      const popularity = Number(get('Popularity'));
      const nbPlays = Number(get('NbPlays'));
      if (![rating, ratingDev, popularity, nbPlays].every(Number.isFinite)) {
        console.log(`Skipped row ${rowNum} (${id}): Non-numeric rating/count`);
        skipped += 1;
        continue;
      }

      const moveErr = validateAndReplayMoves(fen, moves);
      if (moveErr) {
        console.log(`Skipped row ${rowNum} (${id}): ${moveErr}`);
        skipped += 1;
        continue;
      }

      const themes = get('Themes') ? get('Themes').split(/\s+/) : [];
      const openingTags = get('OpeningTags') ? get('OpeningTags').split(/\s+/) : [];
      const gameUrl = get('GameUrl') || null;
      const dailyDate = parseDailyDate(r[colIdx.DailyDate]);

      const existed = Boolean(checkExisting.get(id));
      upsertPuzzle.run({
        id,
        fen,
        moves_uci: moves.join(' '),
        rating: Math.trunc(rating),
        rating_deviation: ratingDev,
        popularity: Math.trunc(popularity),
        nb_plays: Math.trunc(nbPlays),
        daily_date: dailyDate,
        game_url: gameUrl,
        opening_tags: JSON.stringify(openingTags),
      });

      clearThemes.run(id);
      for (const t of themes) {
        insertTheme.run(t);
        const row = getThemeId.get(t);
        if (row) linkTheme.run(id, row.id);
      }

      if (existed) updated += 1;
      else inserted += 1;
    }
  });

  tx();
  closeDb();
  console.log(`Done. inserted=${inserted}, updated=${updated}, skipped=${skipped}`);
}

main();
