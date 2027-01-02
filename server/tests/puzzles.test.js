import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { assignDailyPuzzles } from '../scripts/assign-daily.js';
import { importPuzzlesFromCsv } from '../scripts/import-puzzles.js';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { hashSessionToken } from '../src/utils/crypto.js';
import { validatePuzzleData } from '../src/utils/puzzleValidation.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureCsv = path.join(__dirname, 'fixtures', 'puzzles_sample.csv');

let tempDir;
let db;
let app;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-p11-'));
  db = openConnection(path.join(tempDir, 'p11.db'));
  runMigrations(db);
  app = createApp({ db, enableRateLimit: false });
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function createUserWithCookie(username) {
  const res = db
    .prepare(
      `INSERT INTO users (username, email, password_hash, display_name)
       VALUES (?, ?, 'hash', ?)`
    )
    .run(username, `${username}@x.com`, username);
  const id = Number(res.lastInsertRowid);
  const tok = `tok_${username}`;
  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, datetime('now', '+1 day'))`
  ).run(id, hashSessionToken(tok));
  return { id, username, cookie: `sid=${tok}` };
}

describe('Phase 11: Puzzles, Importer, Daily, Hint Half-Credit', () => {
  it('importer imports Popularity>=90 puzzles from fixture CSV and is idempotent', async () => {
    const first = await importPuzzlesFromCsv(db, fixtureCsv, 100);
    // 10 rows in fixture, fx010 has popularity 60 -> 9 imported, 1 skipped
    expect(first.imported).toBe(9);
    expect(first.skipped).toBe(1);

    const second = await importPuzzlesFromCsv(db, fixtureCsv, 100);
    expect(second.imported).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS cnt FROM puzzles').get().cnt).toBe(9);

    const assigned = assignDailyPuzzles(db, 5, new Date('2026-12-20T00:00:00Z'));
    expect(assigned).toBeGreaterThan(0);
  });

  it('never leaks solution before completion, raises rating on right line, and marks failure on wrong move', async () => {
    await importPuzzlesFromCsv(db, fixtureCsv, 100);
    const alice = createUserWithCookie('alice');
    const bob = createUserWithCookie('bob');

    // Give alice rating 1150 so she gets fx002 (multi-move: f6h5 c4f7 e8e7 d2d3, rating 1150)
    // Remove other puzzles near 1150 so fx002 is guaranteed
    db.prepare(`DELETE FROM puzzles WHERE id <> 'fx002'`).run();

    const nextRes = await request(app)
      .get('/api/puzzles/next')
      .set('Cookie', [alice.cookie]);
    expect(nextRes.status).toBe(200);
    expect(nextRes.body.puzzle.id).toBe('fx002');
    // Solution must NOT appear anywhere in /next response
    const nextJson = JSON.stringify(nextRes.body);
    expect(nextJson).not.toContain('c4f7');
    expect(nextJson).not.toContain('d2d3');
    expect(nextJson).not.toContain('moves_uci');

    // First move of solution (c4f7) -> returns opponentMove e8e7, still not done, no solution leaked
    const m1 = await request(app)
      .post('/api/puzzles/fx002/move')
      .set('Cookie', [alice.cookie])
      .send({ uci: 'c4f7' });
    expect(m1.status).toBe(200);
    expect(m1.body.correct).toBe(true);
    expect(m1.body.done).toBe(false);
    expect(m1.body.opponentMove.uci).toBe('e8e7');
    expect(JSON.stringify(m1.body)).not.toContain('d2d3');

    // Second move (d2d3) -> solved!
    const m2 = await request(app)
      .post('/api/puzzles/fx002/move')
      .set('Cookie', [alice.cookie])
      .send({ uci: 'd2d3' });
    expect(m2.status).toBe(200);
    expect(m2.body.correct).toBe(true);
    expect(m2.body.done).toBe(true);
    expect(m2.body.ratingAfter).toBeGreaterThan(m2.body.ratingBefore);
    expect(m2.body.themes).toEqual(['fork', 'opening']);

    // Bob plays a wrong first move -> fails immediately and loses rating
    await request(app).get('/api/puzzles/next').set('Cookie', [bob.cookie]);
    const wrong = await request(app)
      .post('/api/puzzles/fx002/move')
      .set('Cookie', [bob.cookie])
      .send({ uci: 'h5g5' });
    expect(wrong.status).toBe(200);
    expect(wrong.body.correct).toBe(false);
    expect(wrong.body.done).toBe(true);
    expect(wrong.body.ratingAfter).toBeLessThan(wrong.body.ratingBefore);

    const attempt = db
      .prepare('SELECT solved FROM puzzle_attempts WHERE user_id = ?')
      .get(bob.id);
    expect(attempt.solved).toBe(0);
  });

  it('hint-assisted solve gives half credit and /hint only returns from-square', async () => {
    await importPuzzlesFromCsv(db, fixtureCsv, 100);
    db.prepare(`DELETE FROM puzzles WHERE id <> 'fx008'`).run(); // fx008: rating 1750, line f8e8 e2e8

    const noHintUser = createUserWithCookie('nohint');
    const hintUser = createUserWithCookie('hinted');

    // Unassisted solve
    await request(app).get('/api/puzzles/next').set('Cookie', [noHintUser.cookie]);
    const rNoHint = await request(app)
      .post('/api/puzzles/fx008/move')
      .set('Cookie', [noHintUser.cookie])
      .send({ uci: 'e2e8' });
    const gainNoHint = rNoHint.body.ratingAfter - rNoHint.body.ratingBefore;

    // Hint-assisted solve
    await request(app).get('/api/puzzles/next').set('Cookie', [hintUser.cookie]);
    const hintRes = await request(app)
      .post('/api/puzzles/fx008/hint')
      .set('Cookie', [hintUser.cookie]);
    expect(hintRes.status).toBe(200);
    expect(hintRes.body).toEqual({ from: 'e2' });

    const rHint = await request(app)
      .post('/api/puzzles/fx008/move')
      .set('Cookie', [hintUser.cookie])
      .send({ uci: 'e2e8' });
    const gainHint = rHint.body.ratingAfter - rHint.body.ratingBefore;

    expect(gainNoHint).toBeGreaterThan(0);
    expect(gainHint).toBe(Math.round(gainNoHint * 0.5));
  });

  it('daily puzzle and puzzle stats endpoints work', async () => {
    await importPuzzlesFromCsv(db, fixtureCsv, 100);
    assignDailyPuzzles(db, 3, new Date('2026-12-20T00:00:00Z'));
    const u = createUserWithCookie('dailyuser');

    const daily = await request(app)
      .get('/api/puzzles/daily?date=2026-12-20')
      .set('Cookie', [u.cookie]);
    expect(daily.status).toBe(200);
    expect(daily.body.puzzle.daily_date).toBe('2026-12-20');

    const stats = await request(app)
      .get('/api/puzzles/stats')
      .set('Cookie', [u.cookie]);
    expect(stats.status).toBe(200);
    expect(stats.body.puzzleRating).toBe(1200);
    expect(stats.body.totalAttempts).toBe(0);
  });

  it('validates promotion move UCI suffix (e7e8q) on server', async () => {
    db.prepare(
      `INSERT INTO puzzles (id, fen, moves_uci, rating, rating_deviation, popularity, nb_plays)
       VALUES ('pz_promo', '6k1/4P3/6K1/8/8/8/8/8 b - - 0 1', 'g8h8 e7e8q', 1300, 75, 95, 100)`
    ).run();
    const u = createUserWithCookie('promouser');

    const nextRes = await request(app)
      .get('/api/puzzles/next')
      .set('Cookie', [u.cookie]);
    expect(nextRes.status).toBe(200);
    expect(nextRes.body.puzzle.id).toBe('pz_promo');

    const moveRes = await request(app)
      .post('/api/puzzles/pz_promo/move')
      .set('Cookie', [u.cookie])
      .send({ uci: 'e7e8q' });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.correct).toBe(true);
    expect(moveRes.body.done).toBe(true);
  });

  it('validatePuzzleData rejects bad e1e8 where opponent queen captures rook, rejects non-mate mateIn1, and accepts real back-rank mate', () => {
    // Reproduces the bad puzzle: Black queen on d7 can capture rook on e8!
    const bad = validatePuzzleData({
      fen: '6k1/3q1ppp/8/8/8/8/5PPP/4R1K1 b - - 0 1',
      moves_uci: 'g8h8 e1e8',
      themes: ['backRankMate', 'mateIn1'],
    });
    expect(bad.valid).toBe(false);
    expect(bad.reason).toMatch(/not checkmate/i);

    // Mate-themed puzzle that ends in check (not checkmate)
    const nonMate = validatePuzzleData({
      fen: '4k3/8/8/8/8/8/4R3/4K3 b - - 0 1',
      moves_uci: 'e8d8 e2d2',
      themes: ['mateIn1'],
    });
    expect(nonMate.valid).toBe(false);

    // Valid back-rank mate
    const good = validatePuzzleData({
      fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 b - - 0 1',
      moves_uci: 'g8h8 e1e8',
      themes: ['backRankMate', 'mateIn1'],
    });
    expect(good.valid).toBe(true);
    expect(good.endsInCheckmate).toBe(true);
  });

  it('accepts an alternative mating move on a mate puzzle and rejects a non-mating move', async () => {
    // Two rooks: after g8h8, both Re1e8# and Rd1d8# are checkmate; Re1e2 is not checkmate
    db.prepare(
      `INSERT INTO puzzles (id, fen, moves_uci, rating, rating_deviation, popularity, nb_plays)
       VALUES ('pz_alt', '6k1/5ppp/8/8/8/8/5PPP/3RR1K1 b - - 0 1', 'g8h8 e1e8', 1100, 75, 95, 100)`
    ).run();
    const u1 = createUserWithCookie('alt_ok');
    const u2 = createUserWithCookie('alt_bad');

    // Alternative mate Rd1d8# -> accepted!
    await request(app).get('/api/puzzles/next').set('Cookie', [u1.cookie]);
    const altRes = await request(app)
      .post('/api/puzzles/pz_alt/move')
      .set('Cookie', [u1.cookie])
      .send({ uci: 'd1d8' });
    expect(altRes.status).toBe(200);
    expect(altRes.body.correct).toBe(true);
    expect(altRes.body.done).toBe(true);

    // Non-mating move Re1e2 -> rejected!
    await request(app).get('/api/puzzles/next').set('Cookie', [u2.cookie]);
    const nonMateRes = await request(app)
      .post('/api/puzzles/pz_alt/move')
      .set('Cookie', [u2.cookie])
      .send({ uci: 'e1e2' });
    expect(nonMateRes.status).toBe(200);
    expect(nonMateRes.body.correct).toBe(false);
    expect(nonMateRes.body.done).toBe(true);
  });

  it('persists puzzle levels and stars per user in SQLite and isolates users', async () => {
    const alice = createUserWithCookie('lvl_alice');
    const bob = createUserWithCookie('lvl_bob');

    // Unauthenticated cannot save progress
    const unauth = await request(app)
      .post('/api/puzzles/levels/1/progress')
      .send({ puzzleIndex: 0, solved: true, stars: 3 });
    expect(unauth.status).toBe(401);

    // Reject invalid level or puzzleIndex
    const badLevel = await request(app)
      .post('/api/puzzles/levels/99/progress')
      .set('Cookie', [alice.cookie])
      .send({ puzzleIndex: 0, solved: true, stars: 3 });
    expect(badLevel.status).toBe(400);

    const badIdx = await request(app)
      .post('/api/puzzles/levels/1/progress')
      .set('Cookie', [alice.cookie])
      .send({ puzzleIndex: 5, solved: true, stars: 3 });
    expect(badIdx.status).toBe(400);

    // Alice completes all 5 puzzles in level 1 (one with 2 stars, others with 3)
    for (let i = 0; i < 5; i += 1) {
      const saveRes = await request(app)
        .post('/api/puzzles/levels/1/progress')
        .set('Cookie', [alice.cookie])
        .send({ puzzleIndex: i, solved: true, stars: i === 2 ? 2 : 3 });
      expect(saveRes.status).toBe(200);
      expect(saveRes.body.solvedCount).toBe(i + 1);
      expect(saveRes.body.completed).toBe(i === 4);
    }

    // Replaying slot 2 with lower stars must not downgrade saved stars
    await request(app)
      .post('/api/puzzles/levels/1/progress')
      .set('Cookie', [alice.cookie])
      .send({ puzzleIndex: 2, solved: true, stars: 1 });

    // Alice has level 1 completed (min 2 stars) and level 2 unlocked
    const aliceLevels = await request(app)
      .get('/api/puzzles/levels')
      .set('Cookie', [alice.cookie]);
    expect(aliceLevels.status).toBe(200);
    expect(aliceLevels.body.levels[0]).toMatchObject({
      level: 1,
      solvedCount: 5,
      completed: true,
      stars: 2,
      unlocked: true,
    });
    expect(aliceLevels.body.levels[1]).toMatchObject({
      level: 2,
      solvedCount: 0,
      unlocked: true,
    });

    // Bob is completely unaffected (still 0/5 on level 1, level 2 locked)
    const bobLevels = await request(app)
      .get('/api/puzzles/levels')
      .set('Cookie', [bob.cookie]);
    expect(bobLevels.status).toBe(200);
    expect(bobLevels.body.levels[0]).toMatchObject({
      level: 1,
      solvedCount: 0,
      completed: false,
      stars: 0,
      unlocked: true,
    });
    expect(bobLevels.body.levels[1]).toMatchObject({
      level: 2,
      unlocked: false,
    });
  });
});
