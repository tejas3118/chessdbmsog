import fs from 'node:fs';
import { getDb, closeDb } from '../src/db/connection.js';

// Read-only excerpts from the numbered teaching queries on the seeded database.
const sql = fs.readFileSync(new URL('../../docs/SAMPLE_QUERIES.sql', import.meta.url), 'utf8');
const blocks = sql.split(/^--\s*(\d+)\.\s*$/m);
const selected = new Set([3, 5, 7, 12, 13, 14, 18, 25, 27, 30]);
const db = await getDb();
try {
  for (let i = 1; i < blocks.length; i += 2) {
    const num = Number(blocks[i]);
    if (!selected.has(num)) continue;
    const block = blocks[i + 1];
    const question = block.match(/^-- Q: (.+)$/m)?.[1] || '';
    const query = block.split(/\r?\n/).filter(line => !line.trim().startsWith('--')).join('\n').trim();
    const rows = db.prepare(query).all();
    console.log(JSON.stringify({ query: num, question, totalRows: rows.length, firstThree: rows.slice(0, 3) }));
  }
} finally {
  closeDb();
}
