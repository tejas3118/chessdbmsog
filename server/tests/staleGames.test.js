import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedReference } from '../src/db/seeds/seed_reference.js';

describe('Stale game cleanup & resign/abort', () => {
  let tempDir;
  let db;
  let app;

  beforeEach(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-stale-'));
    db = openConnection(path.join(tempDir, 'test.sqlite'));
    runMigrations(db);
    await seedReference(db);
    app = createApp({ db, enableRateLimit: false });
  });

  afterEach(() => {
    db.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('aborts 0-move games, times out expired clocks, and closes abandoned bot games', async () => {
    const { gameService } = app.locals.services;

    const r1 = await request(app).post('/api/auth/register').send({
      username: 'stale1',
      email: 'stale1@example.com',
      password: 'Password1',
    });
    const u1 = r1.body.user.id;
    const r2 = await request(app).post('/api/auth/register').send({
      username: 'stale2',
      email: 'stale2@example.com',
      password: 'Password1',
    });
    const u2 = r2.body.user.id;

    // 1. 0-move game -> aborted
    const g1 = db
      .prepare(
        `INSERT INTO games (white_user_id, black_user_id, time_control_id, is_rated, status, initial_fen, current_fen, white_time_ms, black_time_ms, started_at)
         VALUES (?, ?, 1, 1, 'active', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 180000, 180000, datetime('now', '-1 hour'))`
      )
      .run(u1, u2).lastInsertRowid;

    // 2. Expired clock game with 1 move -> timeout
    const g2 = db
      .prepare(
        `INSERT INTO games (white_user_id, black_user_id, time_control_id, is_rated, status, initial_fen, current_fen, white_time_ms, black_time_ms, last_move_at, started_at)
         VALUES (?, ?, 1, 1, 'active', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 180000, 1000, datetime('now', '-10 minutes'), datetime('now', '-11 minutes'))`
      )
      .run(u1, u2).lastInsertRowid;
    db.prepare(`INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms) VALUES (?, 1, 'e4', 'e2e4', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 1000)`).run(g2);

    // 3. Abandoned bot game with 1 move -> closed when closeBotGames=true
    const g3 = db
      .prepare(
        `INSERT INTO games (white_user_id, bot_id, time_control_id, is_rated, status, initial_fen, current_fen, white_time_ms, black_time_ms, last_move_at, started_at)
         VALUES (?, 1, 1, 0, 'active', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 600000, 600000, datetime('now', '-5 minutes'), datetime('now', '-6 minutes'))`
      )
      .run(u1).lastInsertRowid;
    db.prepare(`INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms) VALUES (?, 1, 'e4', 'e2e4', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 1000)`).run(g3);

    const closed = gameService.cleanupStaleGames(u1, { closeBotGames: true });
    expect(closed).toBe(3);

    expect(db.prepare('SELECT status, termination FROM games WHERE id = ?').get(g1)).toEqual({
      status: 'aborted',
      termination: 'aborted',
    });
    expect(db.prepare('SELECT status, termination FROM games WHERE id = ?').get(g2)).toEqual({
      status: 'finished',
      termination: 'timeout',
    });
    expect(db.prepare('SELECT status, termination FROM games WHERE id = ?').get(g3)).toEqual({
      status: 'finished',
      termination: 'abandonment',
    });
  });

  it('POST /api/games/:id/resign closes an active bot or live game', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'resigner',
      email: 'resigner@example.com',
      password: 'Password1',
    });
    const sid = reg.headers['set-cookie'][0].split(';')[0].split('=')[1];
    const userId = reg.body.user.id;

    const gId = db
      .prepare(
        `INSERT INTO games (white_user_id, bot_id, time_control_id, is_rated, status, initial_fen, current_fen, white_time_ms, black_time_ms)
         VALUES (?, 1, 1, 0, 'active', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 600000, 600000)`
      )
      .run(userId).lastInsertRowid;

    const res = await request(app)
      .post(`/api/games/${gId}/resign`)
      .set('Cookie', [`sid=${sid}`]);
    expect(res.status).toBe(200);
    expect(res.body.status || res.body.game?.status).toBe('finished');
  });
});
