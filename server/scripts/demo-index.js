import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { openConnection } from '../src/db/connection.js';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-index-demo-'));
const dbPath = path.join(tempDir, 'index_demo.db');
const db = openConnection(dbPath);

try {
  db.exec(`
    CREATE TABLE users (id INTEGER PRIMARY KEY, username TEXT NOT NULL);
    CREATE TABLE games (
      id INTEGER PRIMARY KEY,
      white_user_id INTEGER NOT NULL,
      black_user_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL
    );
  `);

  const insertUser = db.prepare('INSERT INTO users (id, username) VALUES (?, ?)');
  const insertGame = db.prepare(
    'INSERT INTO games (white_user_id, black_user_id, status, started_at) VALUES (?, ?, ?, ?)'
  );

  db.transaction(() => {
    for (let u = 1; u <= 200; u++) {
      insertUser.run(u, `player_${u}`);
    }
    for (let i = 1; i <= 100000; i++) {
      const w = (i % 200) + 1;
      const b = ((i + 7) % 200) + 1;
      const status = i <= 99950 ? 'finished' : 'active';
      const ts = `2026-12-${String((i % 28) + 1).padStart(2, '0')} 12:00:00`;
      insertGame.run(w, b, status, ts);
    }
  })();

  const q1 = `SELECT id, started_at FROM games WHERE white_user_id = 42 ORDER BY started_at DESC LIMIT 20`;
  const q2 = `SELECT id, white_user_id, black_user_id FROM games WHERE status = 'active'`;

  function measure(sql) {
    const plan = db
      .prepare(`EXPLAIN QUERY PLAN ${sql}`)
      .all()
      .map((r) => r.detail)
      .join(' | ');
    const t0 = performance.now();
    const rows = db.prepare(sql).all();
    const ms = (performance.now() - t0).toFixed(3);
    return { plan, ms, rows: rows.length };
  }

  const before1 = measure(q1);
  const before2 = measure(q2);

  db.exec(`
    CREATE INDEX idx_demo_games_white_started ON games(white_user_id, started_at DESC);
    CREATE INDEX idx_demo_games_status ON games(status);
  `);

  const after1 = measure(q1);
  const after2 = measure(q2);

  console.log('=== Index Performance Demo (100,000 games in TEMP DB) ===');
  console.table([
    {
      Query: 'Q1: white_user_id=42 ORDER BY started_at DESC',
      Phase: 'Before Index',
      Time_ms: before1.ms,
      Rows: before1.rows,
      Plan: before1.plan,
    },
    {
      Query: 'Q1: white_user_id=42 ORDER BY started_at DESC',
      Phase: 'After Index',
      Time_ms: after1.ms,
      Rows: after1.rows,
      Plan: after1.plan,
    },
    {
      Query: "Q2: status='active'",
      Phase: 'Before Index',
      Time_ms: before2.ms,
      Rows: before2.rows,
      Plan: before2.plan,
    },
    {
      Query: "Q2: status='active'",
      Phase: 'After Index',
      Time_ms: after2.ms,
      Rows: after2.rows,
      Plan: after2.plan,
    },
  ]);
} finally {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
