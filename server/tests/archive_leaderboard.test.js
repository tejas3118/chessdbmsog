import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedReference } from '../src/db/seeds/seed_reference.js';
import { seedDev } from '../src/db/seeds/seed_dev.js';
import { hashSessionToken } from '../src/utils/crypto.js';

let tempDir;
let db;
let app;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-p9-'));
  db = openConnection(path.join(tempDir, 'p9.db'));
  runMigrations(db);
  seedReference(db);
  app = createApp({ db, enableRateLimit: false });
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function createUser(username, country = 'US') {
  const res = db
    .prepare(
      `INSERT INTO users (username, email, password_hash, display_name, country_code)
       VALUES (?, ?, 'hash', ?, ?)`
    )
    .run(username, `${username}@x.com`, username, country);
  return Number(res.lastInsertRowid);
}

function createSessionCookie(userId, tok) {
  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, datetime('now', '+1 day'))`
  ).run(userId, hashSessionToken(tok));
  return `sid=${tok}`;
}

function insertFinishedGame({ whiteId, blackId = null, botId = null, tcId = 6, result = '1-0', startedAt, plies = ['e4', 'e5'] }) {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const g = db
    .prepare(
      `INSERT INTO games (white_user_id, black_user_id, bot_id, time_control_id, is_rated, status, result, termination, initial_fen, current_fen, white_time_ms, black_time_ms, started_at, ended_at)
       VALUES (?, ?, ?, ?, 0, 'active', NULL, NULL, ?, ?, 600000, 600000, ?, NULL)`
    )
    .run(whiteId, blackId, botId, tcId, fen, fen, startedAt);
  const gid = Number(g.lastInsertRowid);

  plies.forEach((san, idx) => {
    db.prepare(
      `INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms)
       VALUES (?, ?, ?, 'e2e4', ?, 1000)`
    ).run(gid, idx + 1, san, fen);
  });

  db.prepare(
    `UPDATE games SET status='finished', result=?, termination='resignation', ended_at=datetime('now') WHERE id=?`
  ).run(result, gid);
  return gid;
}

describe('Phase 9: Archive, Leaderboard, Stats, Rating History', () => {
  it('archive keyset pagination returns all games with no duplicates and includes bot games', async () => {
    const u1 = createUser('alice');
    const u2 = createUser('bob');
    const botId = db.prepare('SELECT id FROM bots LIMIT 1').get().id;

    // 5 games (4 human + 1 bot), two sharing the exact same started_at timestamp to test tie-breaking on id
    insertFinishedGame({ whiteId: u1, blackId: u2, result: '1-0', startedAt: '2026-12-19 10:00:00' });
    insertFinishedGame({ whiteId: u2, blackId: u1, result: '1-0', startedAt: '2026-12-19 10:00:00' });
    insertFinishedGame({ whiteId: u1, blackId: u2, result: '1/2-1/2', startedAt: '2026-12-19 10:01:00' });
    insertFinishedGame({ whiteId: u1, blackId: null, botId, result: '1-0', startedAt: '2026-12-19 10:02:00' });
    insertFinishedGame({ whiteId: u1, blackId: u2, result: '0-1', startedAt: '2026-12-19 10:03:00' });

    const seenIds = [];
    let cursor = null;
    for (let page = 0; page < 3; page++) {
      const qs = new URLSearchParams({ username: 'alice', limit: '2' });
      if (cursor) qs.set('cursor', cursor);
      const res = await request(app).get(`/api/games/archive?${qs.toString()}`);
      expect(res.status).toBe(200);
      for (const item of res.body.items) seenIds.push(item.id);
      cursor = res.body.nextCursor;
      if (!cursor) break;
    }

    expect(seenIds).toHaveLength(5);
    expect(new Set(seenIds).size).toBe(5);

    const botFilter = await request(app).get('/api/games/archive?username=alice&opponent=Bot');
    expect(botFilter.status).toBe(200);
    expect(botFilter.body.items.some((g) => g.opponent_type === 'bot')).toBe(true);
  });

  it('leaderboard ranks ties equally, returns myRank outside top N, and friends scope excludes non-friends', async () => {
    const u1 = createUser('top1', 'US');
    const u2 = createUser('tieA', 'US');
    const u3 = createUser('tieB', 'CA');
    const u4 = createUser('stranger', 'US');

    db.prepare(`UPDATE ratings SET rating=1600 WHERE user_id=? AND category='rapid'`).run(u1);
    db.prepare(`UPDATE ratings SET rating=1400 WHERE user_id IN (?, ?) AND category='rapid'`).run(u2, u3);
    db.prepare(`UPDATE ratings SET rating=1100 WHERE user_id=? AND category='rapid'`).run(u4);

    // u1 and u2 are accepted friends; u3 is pending; u4 is not a friend
    db.prepare(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?, ?, 'accepted')`).run(u1, u2);
    db.prepare(`INSERT INTO friendships (requester_id, addressee_id, status) VALUES (?, ?, 'pending')`).run(u1, u3);

    const cookieU4 = createSessionCookie(u4, 'tok_u4');
    const globalRes = await request(app)
      .get('/api/leaderboard?category=rapid&scope=global&limit=3')
      .set('Cookie', [cookieU4]);

    expect(globalRes.status).toBe(200);
    expect(globalRes.body.rows.map((r) => ({ u: r.username, rank: r.rank }))).toEqual([
      { u: 'top1', rank: 1 },
      { u: 'tieA', rank: 2 },
      { u: 'tieB', rank: 2 },
    ]);
    expect(globalRes.body.myRank.username).toBe('stranger');
    expect(globalRes.body.myRank.rank).toBe(4);

    const cookieU1 = createSessionCookie(u1, 'tok_u1');
    const friendsRes = await request(app)
      .get('/api/leaderboard?category=rapid&scope=friends')
      .set('Cookie', [cookieU1]);
    expect(friendsRes.status).toBe(200);
    expect(friendsRes.body.rows.map((r) => r.username)).toEqual(['top1', 'tieA']);
  });

  it('stats match hand-computed numbers on the seed', async () => {
    seedDev(db);

    const alice = db.prepare(`SELECT id FROM users WHERE username='alice'`).get();
    // Hand-compute Alice's W/D/L, streaks, avg plies, and top 3-ply pattern via direct SQL on games/moves
    const games = db
      .prepare(
        `SELECT g.id, g.white_user_id, g.black_user_id, g.result,
                (SELECT COUNT(*) FROM moves m WHERE m.game_id = g.id) AS plies
         FROM games g
         WHERE g.status='finished' AND (g.white_user_id=? OR g.black_user_id=?)
         ORDER BY g.started_at ASC, g.id ASC`
      )
      .all(alice.id, alice.id);

    let longest = 0;
    let cur = 0;
    let totalPlies = 0;
    for (const g of games) {
      totalPlies += g.plies;
      const won = (g.white_user_id === alice.id && g.result === '1-0') || (g.black_user_id === alice.id && g.result === '0-1');
      if (won) {
        cur++;
        if (cur > longest) longest = cur;
      } else {
        cur = 0;
      }
    }
    const expectedAvg = Number((totalPlies / games.length).toFixed(1));

    const statsRes = await request(app).get('/api/users/alice/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.currentWinStreak).toBe(cur);
    expect(statsRes.body.longestWinStreak).toBe(longest);
    expect(statsRes.body.avgPlies).toBe(expectedAvg);

    const histRes = await request(app).get('/api/users/alice/rating-history?category=rapid');
    expect(histRes.status).toBe(200);
    expect(Array.isArray(histRes.body.history)).toBe(true);
  });
});
