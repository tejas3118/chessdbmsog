import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedReference } from '../src/db/seeds/seed_reference.js';
import { hashSessionToken } from '../src/utils/crypto.js';

let tempDir;
let db;
let app;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-p13b-'));
  db = openConnection(path.join(tempDir, 'p13b.db'));
  runMigrations(db);
  seedReference(db);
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

describe('Phase 13b: Play vs Computer Bots API', () => {
  it('lists bot categories with bots and creates an unrated game with correct colour slots', async () => {
    const alice = createUserWithCookie('alice');

    const botsRes = await request(app).get('/api/bots');
    expect(botsRes.status).toBe(200);
    expect(botsRes.body.categories.length).toBeGreaterThanOrEqual(3);
    const botId = botsRes.body.categories[0].bots[0].id;

    // White game
    const wRes = await request(app)
      .post('/api/games/bot')
      .set('Cookie', [alice.cookie])
      .send({ bot_id: botId, color: 'white' });
    expect(wRes.status).toBe(201);
    expect(wRes.body.game.is_rated).toBe(0);
    expect(wRes.body.game.white_user_id).toBe(alice.id);
    expect(wRes.body.game.black_user_id).toBeNull();
    expect(wRes.body.game.bot_id).toBe(botId);

    // Black game
    const bRes = await request(app)
      .post('/api/games/bot')
      .set('Cookie', [alice.cookie])
      .send({ bot_id: botId, color: 'black' });
    expect(bRes.status).toBe(201);
    expect(bRes.body.game.is_rated).toBe(0);
    expect(bRes.body.game.white_user_id).toBeNull();
    expect(bRes.body.game.black_user_id).toBe(alice.id);
  });

  it('rejects illegal moves, wrong-turn moves, and bot-reply on human turn', async () => {
    const alice = createUserWithCookie('alice');
    const botId = db.prepare('SELECT id FROM bots LIMIT 1').get().id;

    const createRes = await request(app)
      .post('/api/games/bot')
      .set('Cookie', [alice.cookie])
      .send({ bot_id: botId, color: 'white' });
    const gameId = createRes.body.game.id;

    // bot-reply on human's turn -> rejected
    const earlyReply = await request(app)
      .post(`/api/games/${gameId}/bot-reply`)
      .set('Cookie', [alice.cookie])
      .send({ uci: 'e7e5' });
    expect(earlyReply.status).toBe(400);
    expect(earlyReply.body.error.code).toBe('NOT_BOT_TURN');

    // illegal human move -> rejected
    const illegal = await request(app)
      .post(`/api/games/${gameId}/bot-move`)
      .set('Cookie', [alice.cookie])
      .send({ from: 'e2', to: 'e5' });
    expect(illegal.status).toBe(400);
    expect(illegal.body.error.code).toBe('ILLEGAL_MOVE');

    // valid human move e2e4
    const okMove = await request(app)
      .post(`/api/games/${gameId}/bot-move`)
      .set('Cookie', [alice.cookie])
      .send({ from: 'e2', to: 'e4' });
    expect(okMove.status).toBe(200);
    expect(okMove.body.move.san).toBe('e4');

    // second human move on bot's turn -> rejected
    const wrongTurn = await request(app)
      .post(`/api/games/${gameId}/bot-move`)
      .set('Cookie', [alice.cookie])
      .send({ from: 'd2', to: 'd4' });
    expect(wrongTurn.status).toBe(400);
    expect(wrongTurn.body.error.code).toBe('NOT_YOUR_TURN');

    // valid bot reply e7e5
    const okReply = await request(app)
      .post(`/api/games/${gameId}/bot-reply`)
      .set('Cookie', [alice.cookie])
      .send({ uci: 'e7e5' });
    expect(okReply.status).toBe(200);
    expect(okReply.body.move.san).toBe('e5');
  });

  it('prevents another user from moving in someone else’s bot game and changes no ratings on finish', async () => {
    const alice = createUserWithCookie('alice');
    const bob = createUserWithCookie('bob');
    const botId = db.prepare('SELECT id FROM bots LIMIT 1').get().id;

    const createRes = await request(app)
      .post('/api/games/bot')
      .set('Cookie', [alice.cookie])
      .send({ bot_id: botId, color: 'white' });
    const gameId = createRes.body.game.id;

    // Bob cannot move in Alice's bot game
    const bobMove = await request(app)
      .post(`/api/games/${gameId}/bot-move`)
      .set('Cookie', [bob.cookie])
      .send({ from: 'e2', to: 'e4' });
    expect(bobMove.status).toBe(403);

    // Resign finishes game without touching ratings or rating_history
    const beforeRating = db
      .prepare(`SELECT rating, version FROM ratings WHERE user_id = ? AND category = 'rapid'`)
      .get(alice.id);

    const resignRes = await request(app)
      .post(`/api/games/${gameId}/resign`)
      .set('Cookie', [alice.cookie]);
    expect(resignRes.status).toBe(200);
    expect(resignRes.body.result).toBe('0-1');

    const afterRating = db
      .prepare(`SELECT rating, version FROM ratings WHERE user_id = ? AND category = 'rapid'`)
      .get(alice.id);
    expect(afterRating).toEqual(beforeRating);
    expect(
      db.prepare('SELECT COUNT(*) AS cnt FROM rating_history WHERE game_id = ?').get(gameId).cnt
    ).toBe(0);
  });

  it('closes any previous active bot session and creates a new game ID every time', async () => {
    const alice = createUserWithCookie('alice');
    const botId = db.prepare('SELECT id FROM bots LIMIT 1').get().id;

    // Session 1 with no moves -> should be aborted when session 2 starts
    const s1 = await request(app)
      .post('/api/games/bot')
      .set('Cookie', [alice.cookie])
      .send({ bot_id: botId, color: 'white' });
    expect(s1.status).toBe(201);
    const id1 = s1.body.game.id;

    // Session 2 with 1 move -> should be marked finished (abandonment) when session 3 starts
    const s2 = await request(app)
      .post('/api/games/bot')
      .set('Cookie', [alice.cookie])
      .send({ bot_id: botId, color: 'white' });
    expect(s2.status).toBe(201);
    const id2 = s2.body.game.id;
    expect(id2).not.toBe(id1);

    const g1 = db.prepare('SELECT status, termination FROM games WHERE id = ?').get(id1);
    expect(g1).toEqual({ status: 'aborted', termination: 'aborted' });

    await request(app)
      .post(`/api/games/${id2}/bot-move`)
      .set('Cookie', [alice.cookie])
      .send({ from: 'e2', to: 'e4' });

    const s3 = await request(app)
      .post('/api/games/bot')
      .set('Cookie', [alice.cookie])
      .send({ bot_id: botId, color: 'white' });
    expect(s3.status).toBe(201);
    const id3 = s3.body.game.id;
    expect(id3).not.toBe(id2);

    const g2 = db.prepare('SELECT status, termination, result FROM games WHERE id = ?').get(id2);
    expect(g2).toEqual({ status: 'finished', termination: 'abandonment', result: '0-1' });

    const activeCount = db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM games
         WHERE bot_id IS NOT NULL AND status = 'active' AND (white_user_id = ? OR black_user_id = ?)`
      )
      .get(alice.id, alice.id).cnt;
    expect(activeCount).toBe(1);
  });
});
