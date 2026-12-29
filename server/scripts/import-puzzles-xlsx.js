import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import XLSX from 'xlsx';
import { Decompress } from 'fzstd';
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

function getBand(rating) {
  if (rating < 1000) return 0;
  if (rating <= 1399) return 1;
  if (rating <= 1799) return 2;
  if (rating <= 2199) return 3;
  return 4;
}

function parseArgs() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const fIdx = process.argv.indexOf('--file');
  const lIdx = process.argv.indexOf('--limit');
  const limit = lIdx !== -1 && process.argv[lIdx + 1] ? Number(process.argv[lIdx + 1]) : null;

  let filePath;
  if (fIdx !== -1 && process.argv[fIdx + 1]) {
    filePath = path.resolve(process.argv[fIdx + 1]);
  } else {
    const csv = path.resolve(__dirname, '../data/lichess_db_puzzle.csv');
    const zst = path.resolve(__dirname, '../data/lichess_db_puzzle.csv.zst');
    filePath = fs.existsSync(csv) ? csv : zst;
  }
  return { filePath, limit };
}

function detectFileType(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(4);
  fs.readSync(fd, buf, 0, 4, 0);
  fs.closeSync(fd);
  if (buf[0] === 0x28 && buf[1] === 0xb5 && buf[2] === 0x2f && buf[3] === 0xfd) return 'zstd';
  if ((buf[0] & 0xf0) === 0x50 && buf[1] === 0x2a && buf[2] === 0x4d && buf[3] === 0x18) return 'zstd';
  if (buf[0] === 0x50 && buf[1] === 0x4b) return 'xlsx';
  return 'csv';
}

async function main() {
  const { filePath, limit } = parseArgs();
  const fileType = detectFileType(filePath);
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
      daily_date = COALESCE(excluded.daily_date, puzzles.daily_date),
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
  let colIdx = null;
  const bandCap = limit ? Math.ceil(limit / 5) : Infinity;
  const bandCounts = [0, 0, 0, 0, 0];
  let batch = [];

  const flushBatch = db.transaction((items) => {
    for (const item of items) {
      const existed = Boolean(checkExisting.get(item.id));
      upsertPuzzle.run(item.row);
      clearThemes.run(item.id);
      for (const t of item.themes) {
        insertTheme.run(t);
        const row = getThemeId.get(t);
        if (row) linkTheme.run(item.id, row.id);
      }
      if (existed) updated += 1;
      else inserted += 1;
    }
  });

  const processRow = (r, rowNum, enforceBands) => {
    if (!colIdx) {
      const headers = r.map((h) => String(h).trim());
      if (headers.includes('PuzzleId')) {
        colIdx = {};
        for (const h of REQUIRED_HEADERS) {
          const idx = headers.indexOf(h);
          if (idx === -1) {
            throw new Error(`Missing required header: ${h}`);
          }
          colIdx[h] = idx;
        }
        const dIdx = headers.indexOf('DailyDate');
        if (dIdx !== -1) colIdx.DailyDate = dIdx;
        return false;
      }
      // Headerless Lichess CSV: positional columns
      colIdx = {};
      REQUIRED_HEADERS.forEach((h, idx) => {
        colIdx[h] = idx;
      });
    }

    if (limit && inserted + updated + batch.length >= limit) return true;

    const get = (name) => (colIdx[name] !== undefined ? String(r[colIdx[name]] ?? '').trim() : '');
    const id = get('PuzzleId');
    if (!/^[A-Za-z0-9]{5}$/.test(id)) {
      skipped += 1;
      return false;
    }

    const rating = Number(get('Rating'));
    const ratingDev = Number(get('RatingDeviation'));
    const popularity = Number(get('Popularity'));
    const nbPlays = Number(get('NbPlays'));
    if (![rating, ratingDev, popularity, nbPlays].every(Number.isFinite)) {
      skipped += 1;
      return false;
    }

    if (enforceBands) {
      if (popularity < 80 || nbPlays < 500) return false;
      const band = getBand(rating);
      if (bandCounts[band] >= bandCap) return false;
    }

    const fen = get('FEN');
    const movesStr = get('Moves');
    const moves = movesStr ? movesStr.split(/\s+/) : [];
    if (!fen || moves.length < 2) {
      skipped += 1;
      return false;
    }

    const moveErr = validateAndReplayMoves(fen, moves);
    if (moveErr) {
      console.log(`Skipped row ${rowNum} (${id}): ${moveErr}`);
      skipped += 1;
      return false;
    }

    if (enforceBands) {
      bandCounts[getBand(rating)] += 1;
    }

    const themes = get('Themes') ? get('Themes').split(/\s+/) : [];
    const openingTags = get('OpeningTags') ? get('OpeningTags').split(/\s+/) : [];
    const gameUrl = get('GameUrl') || null;
    const dailyDate = colIdx.DailyDate !== undefined ? parseDailyDate(r[colIdx.DailyDate]) : null;

    batch.push({
      id,
      themes,
      row: {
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
      },
    });

    if (batch.length >= 1000) {
      flushBatch(batch);
      batch = [];
    }

    return Boolean(limit && inserted + updated + batch.length >= limit);
  };

  if (fileType === 'xlsx') {
    const wb = XLSX.readFile(filePath, { cellDates: true });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    let rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    const isSingleColCsv =
      rows.length > 0 &&
      (rows[0].length === 1 ||
        (typeof rows[0][0] === 'string' && rows[0][0].includes(',') && rows[0].slice(1).every((c) => c === '')));
    if (isSingleColCsv) {
      rows = rows.filter((r) => String(r[0] ?? '').trim() !== '').map((r) => parseCsvLine(String(r[0])));
    }
    for (let i = 0; i < rows.length; i += 1) {
      if (processRow(rows[i], i + 1, false)) break;
    }
  } else {
    await new Promise((resolve, reject) => {
      const stream = fs.createReadStream(filePath, { highWaterMark: 64 * 1024 });
      const decoder = new TextDecoder('utf-8');
      let leftover = '';
      let rowNum = 0;
      let done = false;

      const handleText = (text) => {
        if (done) return;
        const data = leftover + text;
        const lines = data.split(/\r?\n/);
        leftover = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          rowNum += 1;
          if (processRow(parseCsvLine(line), rowNum, true)) {
            done = true;
            stream.destroy();
            resolve();
            return;
          }
        }
      };

      if (fileType === 'zstd') {
        const zstd = new Decompress((chunk) => {
          handleText(decoder.decode(chunk, { stream: true }));
        });
        stream.on('data', (chunk) => {
          if (!done) zstd.push(new Uint8Array(chunk));
        });
        stream.on('end', () => {
          if (!done) {
            zstd.push(new Uint8Array(0), true);
            if (leftover.trim()) {
              rowNum += 1;
              processRow(parseCsvLine(leftover), rowNum, true);
            }
            resolve();
          }
        });
      } else {
        stream.on('data', (chunk) => handleText(decoder.decode(chunk, { stream: true })));
        stream.on('end', () => {
          if (!done) {
            if (leftover.trim()) {
              rowNum += 1;
              processRow(parseCsvLine(leftover), rowNum, true);
            }
            resolve();
          }
        });
      }

      stream.on('close', () => {
        if (done) resolve();
      });
      stream.on('error', reject);
    });
  }

  if (batch.length > 0) {
    flushBatch(batch);
    batch = [];
  }

  closeDb();
  console.log(`Done. inserted=${inserted}, updated=${updated}, skipped=${skipped}, bands=${JSON.stringify(bandCounts)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
