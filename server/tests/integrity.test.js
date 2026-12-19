import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demosPath = path.resolve(__dirname, '../../docs/INTEGRITY_DEMOS.sql');

function parseIntegrityDemos() {
  const lines = fs.readFileSync(demosPath, 'utf8').split(/\r?\n/);
  const demos = [];
  let label = null;
  let buf = [];

  for (const line of lines) {
    const m = line.match(/^--\s*\[FAIL:\s*([^\]]+)\]/);
    if (m) {
      if (label && buf.length) {
        demos.push({ label, sql: buf.join('\n').trim() });
      }
      label = m[1].trim();
      buf = [];
      continue;
    }
    if (line.trim().startsWith('--')) continue;
    if (label && line.trim()) {
      buf.push(line);
    }
  }
  if (label && buf.length) {
    demos.push({ label, sql: buf.join('\n').trim() });
  }
  return demos;
}

let tempDir;
let db;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-integrity-'));
  db = openConnection(path.join(tempDir, 'test.db'));
  runMigrations(db);

  // Minimal fixture so UNIQUE (alice), COMPOSITE FK (tournament 1, game 1), and TRIGGER (finished game 1) hit their exact constraints
  db.prepare(`INSERT INTO time_controls (label, time_class, base_seconds, increment_seconds) VALUES ('10 min', 'rapid', 600, 0)`).run();
  db.prepare(`INSERT INTO users (username, email, password_hash, display_name) VALUES ('alice', 'alice@example.com', 'h', 'Alice')`).run();
  db.prepare(`INSERT INTO users (username, email, password_hash, display_name) VALUES ('bob', 'bob@example.com', 'h', 'Bob')`).run();
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  db.prepare(`
    INSERT INTO games (white_user_id, black_user_id, time_control_id, status, result, termination, ended_at, initial_fen, current_fen, white_time_ms, black_time_ms)
    VALUES (1, 2, 1, 'finished', '1-0', 'resignation', datetime('now'), ?, ?, 600000, 600000)
  `).run(fen, fen);
  db.prepare(`INSERT INTO tournaments (title, format, time_control_id, max_players, start_at, created_by) VALUES ('T1', 'arena', 1, 8, datetime('now'), 1)`).run();
  db.prepare(`INSERT INTO tournament_players (tournament_id, user_id) VALUES (1, 1)`).run();
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('docs/INTEGRITY_DEMOS.sql constraint failures', () => {
  const expectedErrors = {
    'NOT NULL': /NOT NULL constraint failed/,
    UNIQUE: /UNIQUE constraint failed/,
    CHECK: /CHECK constraint failed/,
    FK: /FOREIGN KEY constraint failed/,
    'COMPOSITE FK': /FOREIGN KEY constraint failed/,
    'TRIGGER RAISE': /Cannot insert move into non-active game/,
  };

  it('parses all 6 expected integrity demo statements', () => {
    const demos = parseIntegrityDemos();
    expect(demos.map((d) => d.label)).toEqual(Object.keys(expectedErrors));
  });

  for (const demo of parseIntegrityDemos()) {
    it(`rejects [${demo.label}] with expected SQLite error`, () => {
      expect(() => db.exec(demo.sql)).toThrow(expectedErrors[demo.label]);
    });
  }
});
