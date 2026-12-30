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

function extractPlaylistId(rawUrl) {
  const str = String(rawUrl || '').trim();
  if (!str) return null;
  try {
    const u = new URL(str);
    const list = u.searchParams.get('list');
    if (list) return list.trim();
    const v = u.searchParams.get('v');
    if (v) return v.trim();
    const seg = u.pathname.split('/').filter(Boolean).pop();
    return seg || null;
  } catch {
    return null;
  }
}

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const csvPath = path.resolve(__dirname, '../../seed/lessons.csv');
  const lines = fs.readFileSync(csvPath, 'utf8').split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) {
    console.log('Seeded 0 lessons.');
    return;
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim());
  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));

  const db = await getDb();
  const upsert = db.prepare(`
    INSERT INTO lessons (title, description, level, category, playlist_id, position)
    VALUES (@title, @description, @level, @category, @playlist_id, @position)
    ON CONFLICT(playlist_id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      level = excluded.level,
      category = excluded.category,
      position = excluded.position
  `);

  let count = 0;
  const tx = db.transaction(() => {
    for (let i = 1; i < lines.length; i += 1) {
      const r = parseCsvLine(lines[i]);
      const get = (name) => String(r[idx[name]] ?? '').trim();
      const title = get('title');
      const playlistId = extractPlaylistId(get('youtube_url'));
      if (!title || !playlistId) continue;

      upsert.run({
        title,
        description: get('description'),
        level: get('level') || 'beginner',
        category: get('category') || 'basics',
        playlist_id: playlistId,
        position: Math.trunc(Number(get('position')) || i),
      });
      count += 1;
    }
  });

  tx();
  closeDb();
  console.log(`Seeded ${count} lessons from ${csvPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
