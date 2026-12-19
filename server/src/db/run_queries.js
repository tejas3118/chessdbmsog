import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from './connection.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const queriesPath = path.resolve(__dirname, '../../../docs/SAMPLE_QUERIES.sql');

const raw = fs.readFileSync(queriesPath, 'utf8');
const lines = raw.split(/\r?\n/);

const queries = [];
let currentNum = null;
let currentQuestion = '';
let buffer = [];

function flush() {
  const sql = buffer.join('\n').trim();
  if (sql && currentNum !== null) {
    queries.push({ num: currentNum, question: currentQuestion, sql });
  }
  buffer = [];
}

for (const line of lines) {
  const numMatch = line.match(/^--\s*(\d+)\.\s*$/);
  if (numMatch) {
    flush();
    currentNum = Number(numMatch[1]);
    currentQuestion = '';
    continue;
  }
  const qMatch = line.match(/^--\s*Q:\s*(.+)$/);
  if (qMatch && buffer.length === 0) {
    currentQuestion = qMatch[1].trim();
    continue;
  }
  if (line.trim().startsWith('--')) continue;
  if (currentNum !== null) {
    buffer.push(line);
  }
}
flush();

if (queries.length !== 30) {
  console.error(`Expected 30 queries in SAMPLE_QUERIES.sql, found ${queries.length}`);
  process.exit(1);
}

const db = await getDb();

try {
  db.exec('BEGIN');
  for (const q of queries) {
    const stmt = db.prepare(q.sql);
    if (stmt.reader) {
      const rows = stmt.all();
      console.log(`Q${q.num}: ${rows.length} rows — ${q.question}`);
    } else {
      const info = stmt.run();
      console.log(`Q${q.num}: ${info.changes} changes — ${q.question}`);
    }
  }
  db.exec('ROLLBACK');
  console.log(`All ${queries.length} queries passed and rolled back cleanly.`);
} catch (err) {
  try {
    db.exec('ROLLBACK');
  } catch {
    // ignore
  }
  console.error('Query execution failed:', err.message);
  process.exit(1);
} finally {
  closeDb();
}
