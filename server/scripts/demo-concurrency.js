import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openConnection } from '../src/db/connection.js';

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-conc-'));
const dbPath = path.join(tempDir, 'conc.db');

const c1 = openConnection(dbPath);
const c2 = openConnection(dbPath);
c1.pragma('busy_timeout = 0');
c2.pragma('busy_timeout = 0');

try {
  c1.exec(`
    CREATE TABLE ratings (
      user_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      rating INTEGER NOT NULL,
      version INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (user_id, category)
    );
    INSERT INTO ratings (user_id, category, rating, version) VALUES (1, 'rapid', 1200, 0);
  `);

  // (i) Naive read-modify-write loses an update
  const r1 = c1.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  const r2 = c2.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  c1.prepare(`UPDATE ratings SET rating = ? WHERE user_id=1 AND category='rapid'`).run(r1 + 16);
  c2.prepare(`UPDATE ratings SET rating = ? WHERE user_id=1 AND category='rapid'`).run(r2 + 10);
  const naiveFinal = c1.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  console.log(
    naiveFinal === 1210
      ? `PASS [Naive Lost Update]: expected 1226 if serialized, got ${naiveFinal} (c1's +16 was overwritten)`
      : `FAIL [Naive Lost Update]: got ${naiveFinal}`
  );

  // Reset to 1200, version 0
  c1.prepare(`UPDATE ratings SET rating=1200, version=0 WHERE user_id=1 AND category='rapid'`).run();

  // (ii) Fixed with BEGIN IMMEDIATE (c2 hits SQLITE_BUSY, retries after c1 commits)
  c1.exec('BEGIN IMMEDIATE');
  const imm1 = c1.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;

  let c2SawBusy = false;
  try {
    c2.exec('BEGIN IMMEDIATE');
  } catch (err) {
    if (err.code === 'SQLITE_BUSY') c2SawBusy = true;
  }

  c1.prepare(`UPDATE ratings SET rating = ? WHERE user_id=1 AND category='rapid'`).run(imm1 + 16);
  c1.exec('COMMIT');

  // c2 retries now that write lock is released
  c2.exec('BEGIN IMMEDIATE');
  const imm2 = c2.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  c2.prepare(`UPDATE ratings SET rating = ? WHERE user_id=1 AND category='rapid'`).run(imm2 + 10);
  c2.exec('COMMIT');

  const immFinal = c1.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  console.log(
    c2SawBusy && immFinal === 1226
      ? `PASS [BEGIN IMMEDIATE]: c2 caught SQLITE_BUSY, retried after commit -> final=${immFinal}`
      : `FAIL [BEGIN IMMEDIATE]: busy=${c2SawBusy}, final=${immFinal}`
  );

  // Reset to 1200, version 0
  c1.prepare(`UPDATE ratings SET rating=1200, version=0 WHERE user_id=1 AND category='rapid'`).run();

  // (iii) Fixed with optimistic version-column validation
  const rowA = c1.prepare(`SELECT rating, version FROM ratings WHERE user_id=1 AND category='rapid'`).get();
  const rowB = c2.prepare(`SELECT rating, version FROM ratings WHERE user_id=1 AND category='rapid'`).get();

  const resA = c1
    .prepare(`UPDATE ratings SET rating=?, version=version+1 WHERE user_id=1 AND category='rapid' AND version=?`)
    .run(rowA.rating + 16, rowA.version);

  const resB1 = c2
    .prepare(`UPDATE ratings SET rating=?, version=version+1 WHERE user_id=1 AND category='rapid' AND version=?`)
    .run(rowB.rating + 10, rowB.version);

  let retriedChanges = 0;
  if (resB1.changes === 0) {
    const fresh = c2.prepare(`SELECT rating, version FROM ratings WHERE user_id=1 AND category='rapid'`).get();
    retriedChanges = c2
      .prepare(`UPDATE ratings SET rating=?, version=version+1 WHERE user_id=1 AND category='rapid' AND version=?`)
      .run(fresh.rating + 10, fresh.version).changes;
  }

  const optFinal = c1.prepare(`SELECT rating FROM ratings WHERE user_id=1 AND category='rapid'`).get().rating;
  console.log(
    resA.changes === 1 && resB1.changes === 0 && retriedChanges === 1 && optFinal === 1226
      ? `PASS [Optimistic Version]: c2 got 0 rows changed on stale version, retried -> final=${optFinal}`
      : `FAIL [Optimistic Version]: optFinal=${optFinal}`
  );
} finally {
  c1.close();
  c2.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
