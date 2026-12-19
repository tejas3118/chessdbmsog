import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from './connection.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const raPath = path.resolve(__dirname, '../../../docs/RELATIONAL_ALGEBRA.md');

const markdown = fs.readFileSync(raPath, 'utf8');
const sqlBlocks = [...markdown.matchAll(/```sql\r?\n([\s\S]*?)```/g)].map((m) =>
  m[1].trim()
);

if (sqlBlocks.length === 0) {
  console.error('No SQL blocks found in docs/RELATIONAL_ALGEBRA.md');
  process.exit(1);
}

const db = await getDb();

try {
  sqlBlocks.forEach((sql, idx) => {
    const rows = db.prepare(sql).all();
    console.log(`Query ${idx + 1}: OK (${rows.length} rows)`);
  });
  console.log(`All ${sqlBlocks.length} SQL queries executed cleanly.`);
} finally {
  closeDb();
}
