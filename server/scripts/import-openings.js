import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import { getDb, closeDb } from '../src/db/connection.js';

async function main() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const dir = path.resolve(__dirname, '../../seed/openings');
  const files = ['a.tsv', 'b.tsv', 'c.tsv', 'd.tsv', 'e.tsv'];

  const db = await getDb();
  const upsert = db.prepare(`
    INSERT INTO openings (eco, family, name, pgn, uci, final_fen)
    VALUES (@eco, @family, @name, @pgn, @uci, @final_fen)
    ON CONFLICT(pgn) DO UPDATE SET
      eco = excluded.eco,
      family = excluded.family,
      name = excluded.name,
      uci = excluded.uci,
      final_fen = excluded.final_fen
  `);

  let total = 0;
  let skipped = 0;

  const tx = db.transaction(() => {
    for (const file of files) {
      const fullPath = path.join(dir, file);
      if (!fs.existsSync(fullPath)) continue;
      const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.split('\t');
        if (parts.length < 3) continue;
        const eco = parts[0].trim();
        const name = parts[1].trim();
        const pgn = parts[2].trim();
        if (eco.toLowerCase() === 'eco' && name.toLowerCase() === 'name') continue;

        const family = name.split(':')[0].trim();
        try {
          const chess = new Chess();
          chess.loadPgn(pgn);
          const verbose = chess.history({ verbose: true });
          const uci = verbose.map((m) => `${m.from}${m.to}${m.promotion || ''}`).join(' ');
          const finalFen = chess.fen();
          upsert.run({ eco, family, name, pgn, uci, final_fen: finalFen });
          total += 1;
        } catch {
          skipped += 1;
        }
      }
    }
  });

  tx();
  closeDb();
  console.log(`Imported ${total} openings (skipped=${skipped})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
