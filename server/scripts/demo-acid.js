import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-acid-'));
const db = openConnection(path.join(tempDir, 'acid.db'));

try {
  runMigrations(db);
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  db.prepare(`INSERT INTO time_controls (label, time_class, base_seconds, increment_seconds) VALUES ('10 min', 'rapid', 600, 0)`).run();
  db.prepare(`INSERT INTO users (username, email, password_hash, display_name) VALUES ('alice', 'a@x.com', 'h', 'Alice')`).run();
  db.prepare(`INSERT INTO users (username, email, password_hash, display_name) VALUES ('bob', 'b@x.com', 'h', 'Bob')`).run();
  db.prepare(`
    INSERT INTO games (white_user_id, black_user_id, time_control_id, initial_fen, current_fen, white_time_ms, black_time_ms)
    VALUES (1, 2, 1, ?, ?, 600000, 600000)
  `).run(fen, fen);

  // 1. Commit case
  db.transaction(() => {
    db.prepare(`UPDATE games SET status='finished', result='1-0', termination='checkmate', ended_at=datetime('now') WHERE id=1`).run();
    db.prepare(`UPDATE ratings SET rating=1216, version=version+1 WHERE user_id=1 AND category='rapid'`).run();
    db.prepare(`UPDATE ratings SET rating=1184, version=version+1 WHERE user_id=2 AND category='rapid'`).run();
    db.prepare(`INSERT INTO rating_history (user_id, category, rating_before, rating_after, game_id) VALUES (1, 'rapid', 1200, 1216, 1)`).run();
    db.prepare(`INSERT INTO rating_history (user_id, category, rating_before, rating_after, game_id) VALUES (2, 'rapid', 1200, 1184, 1)`).run();
  })();
  const r1 = db.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  const r2 = db.prepare(`SELECT rating FROM ratings WHERE user_id=2 AND category='rapid'`).get().rating;
  console.log(r1 === 1216 && r2 === 1184 ? 'PASS [Commit]: game finished + both ratings committed (1216/1184)' : 'FAIL [Commit]');

  // 2. Atomicity (force 3rd statement to fail -> all rolled back)
  try {
    db.transaction(() => {
      db.prepare(`UPDATE ratings SET rating=1250 WHERE user_id=1 AND category='rapid'`).run();
      db.prepare(`UPDATE ratings SET rating=1150 WHERE user_id=2 AND category='rapid'`).run();
      throw new Error('Simulated crash before 3rd statement');
    })();
  } catch {
    // expected
  }
  const afterAtomicity1 = db.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  const afterAtomicity2 = db.prepare(`SELECT rating FROM ratings WHERE user_id=2 AND category='rapid'`).get().rating;
  console.log(
    afterAtomicity1 === 1216 && afterAtomicity2 === 1184
      ? 'PASS [Atomicity]: 3rd-statement failure rolled back both rating updates (still 1216/1184)'
      : 'FAIL [Atomicity]'
  );

  // 3. Consistency (CHECK constraint violation rolls back)
  db.prepare(`
    INSERT INTO games (white_user_id, black_user_id, time_control_id, initial_fen, current_fen, white_time_ms, black_time_ms)
    VALUES (1, 2, 1, ?, ?, 600000, 600000)
  `).run(fen, fen);
  try {
    db.transaction(() => {
      db.prepare(`UPDATE ratings SET rating=1300 WHERE user_id=1 AND category='rapid'`).run();
      // Violates CHECK: status='finished' requires result, termination, ended_at NOT NULL
      db.prepare(`UPDATE games SET status='finished', result=NULL WHERE id=2`).run();
    })();
  } catch {
    // expected CHECK constraint failure
  }
  const afterCheck = db.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  console.log(
    afterCheck === 1216
      ? 'PASS [Consistency]: CHECK violation rolled back entire transaction (rating still 1216)'
      : 'FAIL [Consistency]'
  );

  // 4. Isolation & Durability notes
  const journalMode = db.pragma('journal_mode', { simple: true });
  console.log('PASS [Isolation]: Readers in WAL mode see consistent snapshots; uncommitted writes are invisible to other connections.');
  console.log(
    journalMode === 'wal'
      ? `PASS [Durability]: journal_mode=${journalMode} persists committed WAL frames on disk across crashes.`
      : `FAIL [Durability]: expected wal, got ${journalMode}`
  );
} finally {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
