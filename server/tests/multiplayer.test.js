import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { io as ioClient } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { createChallengeRepository } from '../src/repositories/challengeRepository.js';
import { createGameRepository } from '../src/repositories/gameRepository.js';
import { createUserRepository } from '../src/repositories/userRepository.js';
import { createChallengeService } from '../src/services/challengeService.js';
import { createGameService } from '../src/services/gameService.js';
import { attachSocketServer } from '../src/socket/index.js';
import { hashSessionToken } from '../src/utils/crypto.js';
import { calculateElo } from '../src/utils/elo.js';

let tempDir;
let db;
let userRepo;
let gameRepo;
let challengeRepo;
let gameService;
let challengeService;
let u1;
let u2;
let tcBlitz;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-19T12:00:00Z'));

  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-mp-'));
  db = openConnection(path.join(tempDir, 'mp.db'));
  runMigrations(db);

  userRepo = createUserRepository(db);
  gameRepo = createGameRepository(db);
  challengeRepo = createChallengeRepository(db);
  gameService = createGameService({ gameRepo, challengeRepo, userRepo });
  challengeService = createChallengeService({ challengeRepo, gameService });

  u1 = userRepo.createUserWithStartingRating({
    username: 'p1',
    email: 'p1@x.com',
    passwordHash: 'h',
    displayName: 'P1',
    startingRating: 1200,
  }).id;
  u2 = userRepo.createUserWithStartingRating({
    username: 'p2',
    email: 'p2@x.com',
    passwordHash: 'h',
    displayName: 'P2',
    startingRating: 1200,
  }).id;

  tcBlitz = challengeRepo.findOrCreateTimeControl({
    baseSeconds: 180,
    incrementSeconds: 2,
  });
});

afterEach(() => {
  gameService.cleanupTimers();
  vi.useRealTimers();
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('Elo calculation', () => {
  it('computes equal ratings (+/-16), upset case, and floor 100', () => {
    expect(calculateElo({ whiteRating: 1200, blackRating: 1200, result: '1-0' })).toEqual({
      whiteAfter: 1216,
      blackAfter: 1184,
    });

    const upset = calculateElo({ whiteRating: 1000, blackRating: 1600, result: '1-0' });
    expect(upset.whiteAfter - 1000).toBeGreaterThan(28);
    expect(1600 - upset.blackAfter).toBeGreaterThan(28);

    const floored = calculateElo({ whiteRating: 100, blackRating: 1500, result: '0-1' });
    expect(floored.whiteAfter).toBe(100);
  });
});

describe('GameService & ChallengeService multiplayer logic', () => {
  it('flags on timeout after both sides move once', () => {
    const start = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });

    // Ply 1 & 2: clocks do not deduct yet
    gameService.makeMove({ gameId: start.gameId, userId: u1, from: 'e2', to: 'e4' });
    gameService.makeMove({ gameId: start.gameId, userId: u2, from: 'e7', to: 'e5' });

    // Advance 180s -> White flags!
    vi.advanceTimersByTime(180_000);
    const row = gameRepo.findGameRow(start.gameId);
    expect(row.status).toBe('finished');
    expect(row.result).toBe('0-1');
    expect(row.termination).toBe('timeout');
  });

  it('adds increment on move once clocks are running', () => {
    const start = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz, // 180s + 2s
      isRated: false,
    });

    gameService.makeMove({ gameId: start.gameId, userId: u1, from: 'e2', to: 'e4' });
    gameService.makeMove({ gameId: start.gameId, userId: u2, from: 'e7', to: 'e5' });

    vi.advanceTimersByTime(5_000);
    const res = gameService.makeMove({
      gameId: start.gameId,
      userId: u1,
      from: 'g1',
      to: 'f3',
    });
    // 180000 - 5000 + 2000 = 177000
    expect(res.state.clocks.w).toBe(177_000);
  });

  it('allows abort before 2nd ply and rejects abort at 2nd ply+', () => {
    const g1 = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });
    gameService.makeMove({ gameId: g1.gameId, userId: u1, from: 'e2', to: 'e4' });
    const aborted = gameService.abortGame({ gameId: g1.gameId, userId: u2 });
    expect(aborted.status).toBe('aborted');
    expect(gameRepo.findGameRow(g1.gameId).status).toBe('aborted');

    const g2 = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });
    gameService.makeMove({ gameId: g2.gameId, userId: u1, from: 'e2', to: 'e4' });
    gameService.makeMove({ gameId: g2.gameId, userId: u2, from: 'e7', to: 'e5' });
    expect(() => gameService.abortGame({ gameId: g2.gameId, userId: u1 })).toThrow(
      /Cannot abort/
    );
  });

  it('rejects illegal move and wrong-turn move with state unchanged', () => {
    const start = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: false,
    });

    expect(() =>
      gameService.makeMove({ gameId: start.gameId, userId: u1, from: 'e2', to: 'e5' })
    ).toThrow(/Illegal chess move/);

    expect(() =>
      gameService.makeMove({ gameId: start.gameId, userId: u2, from: 'e7', to: 'e5' })
    ).toThrow(/not your turn/i);

    const details = gameRepo.findGameWithDetails(start.gameId);
    expect(details.moves).toHaveLength(0);
  });

  it('supports resign and draw offer flow', () => {
    const g1 = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });
    const resigned = gameService.resignGame({ gameId: g1.gameId, userId: u1 });
    expect(resigned.result).toBe('0-1');
    expect(resigned.termination).toBe('resignation');

    const g2 = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });
    gameService.offerDraw({ gameId: g2.gameId, userId: u1 });
    const drawn = gameService.acceptDraw({ gameId: g2.gameId, userId: u2 });
    expect(drawn.result).toBe('1/2-1/2');
    expect(drawn.termination).toBe('draw_agreement');
  });

  it('enforces duplicate-game guard (ALREADY_IN_GAME)', () => {
    gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });

    expect(() =>
      gameService.joinQueue({ userId: u1, time_control_id: tcBlitz.id, is_rated: true })
    ).toThrow(/already have an active game/i);

    expect(() =>
      challengeService.createChallenge({ creatorId: u1, time_control_id: tcBlitz.id })
    ).toThrow(/already have an active game/i);
  });

  it('leaves no half-finished game on forced failure and writes exactly 2 rating_history rows on rated finish', () => {
    const g = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });

    expect(() =>
      gameRepo.finishGameTransaction({
        gameId: g.gameId,
        result: '1-0',
        termination: 'resignation',
        isRated: true,
        category: 'blitz',
        whiteUserId: u1,
        blackUserId: u2,
        calculateElo,
        beforeRatingUpdateHook: () => {
          throw new Error('FORCED_FAILURE');
        },
      })
    ).toThrow('FORCED_FAILURE');

    expect(gameRepo.findGameRow(g.gameId).status).toBe('active');
    expect(db.prepare('SELECT COUNT(*) AS cnt FROM rating_history').get().cnt).toBe(0);

    // Now finish normally
    gameService.resignGame({ gameId: g.gameId, userId: u2 });
    expect(gameRepo.findGameRow(g.gameId).status).toBe('finished');
    expect(
      db.prepare('SELECT COUNT(*) AS cnt FROM rating_history WHERE game_id = ?').get(g.gameId).cnt
    ).toBe(2);
  });

  it('retries when a stale rating version is encountered instead of losing an update', () => {
    const g = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: true,
    });

    let bumped = false;
    const res = gameService.finishGame(g.gameId, {
      result: '1-0',
      termination: 'checkmate',
      beforeRatingUpdateHook: (attempt) => {
        if (attempt === 1 && !bumped) {
          bumped = true;
          // Simulate concurrent rating update bumping version for u1
          db.prepare(
            `UPDATE ratings SET rating = 1250, version = version + 1 WHERE user_id = ? AND category = 'blitz'`
          ).run(u1);
        }
      },
    });

    expect(bumped).toBe(true);
    expect(res.status).toBe('finished');
    // Second attempt read fresh 1250 vs 1200 and applied Elo cleanly without losing the 1250 update
    const r1 = db
      .prepare(`SELECT rating, version FROM ratings WHERE user_id = ? AND category = 'blitz'`)
      .get(u1);
    expect(r1.rating).toBeGreaterThan(1250);
    expect(r1.version).toBe(2);
  });

  it('BUG 1: plays 1. Nf3 Nf6 2. Nc3 through gameService and socket game:move with exact client payload', async () => {
    // 1. Direct gameService test
    const g = gameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: false,
    });

    const m1 = gameService.makeMove({ gameId: g.gameId, userId: u1, from: 'g1', to: 'f3', promotion: undefined });
    expect(m1.move.san).toBe('Nf3');
    const m2 = gameService.makeMove({ gameId: g.gameId, userId: u2, from: 'g8', to: 'f6', promotion: undefined });
    expect(m2.move.san).toBe('Nf6');
    const m3 = gameService.makeMove({ gameId: g.gameId, userId: u1, from: 'b1', to: 'c3', promotion: undefined });
    expect(m3.move.san).toBe('Nc3');

    // Clean up first game before socket test
    gameService.resignGame({ gameId: g.gameId, userId: u1 });

    // 2. Real Socket.IO test with real timers
    vi.useRealTimers();
    const app = createApp({ db, enableRateLimit: false });
    const httpServer = http.createServer(app);
    const { authService, gameService: sockGameService } = app.locals.services;
    attachSocketServer(httpServer, { authService, gameService: sockGameService });

    await new Promise((resolve) => httpServer.listen(0, resolve));
    const port = httpServer.address().port;

    const tok1 = 'tok_knight_1';
    const tok2 = 'tok_knight_2';
    db.prepare(`INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, datetime('now', '+1 day'))`).run(
      u1,
      hashSessionToken(tok1)
    );
    db.prepare(`INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, datetime('now', '+1 day'))`).run(
      u2,
      hashSessionToken(tok2)
    );

    const s1 = ioClient(`http://localhost:${port}`, {
      extraHeaders: { cookie: `sid=${tok1}` },
      transports: ['websocket'],
    });
    const s2 = ioClient(`http://localhost:${port}`, {
      extraHeaders: { cookie: `sid=${tok2}` },
      transports: ['websocket'],
    });

    await Promise.all([
      new Promise((r) => s1.on('connect', r)),
      new Promise((r) => s2.on('connect', r)),
    ]);

    const sg = sockGameService.startNewGame({
      whiteUserId: u1,
      blackUserId: u2,
      timeControl: tcBlitz,
      isRated: false,
    });

    const emitAck = (sock, payload) =>
      new Promise((resolve, reject) => {
        sock.emit('game:move', payload, (res) => {
          if (!res?.ok) reject(new Error(res?.error?.message || 'failed'));
          else resolve(res.data);
        });
      });

    const sm1 = await emitAck(s1, { gameId: sg.gameId, from: 'g1', to: 'f3' });
    expect(sm1.move.san).toBe('Nf3');
    const sm2 = await emitAck(s2, { gameId: sg.gameId, from: 'g8', to: 'f6' });
    expect(sm2.move.san).toBe('Nf6');
    const sm3 = await emitAck(s1, { gameId: sg.gameId, from: 'b1', to: 'c3' });
    expect(sm3.move.san).toBe('Nc3');

    s1.disconnect();
    s2.disconnect();
    sockGameService.cleanupTimers();
    await new Promise((resolve) => httpServer.close(resolve));
  });

  it('BUG 2: quick play pairs two users (1200 & 1260), pairs widened range on timer tick, and never pairs mismatched is_rated', () => {
    db.prepare(`UPDATE ratings SET rating = 1200 WHERE user_id = ? AND category = 'blitz'`).run(u1);
    db.prepare(`UPDATE ratings SET rating = 1260 WHERE user_id = ? AND category = 'blitz'`).run(u2);

    // 1. Mismatched is_rated must NOT pair
    const q1 = gameService.joinQueue({ userId: u1, time_control_id: tcBlitz.id, is_rated: true });
    expect(q1.matched).toBe(false);
    const q2Mismatch = gameService.joinQueue({ userId: u2, time_control_id: tcBlitz.id, is_rated: false });
    expect(q2Mismatch.matched).toBe(false);
    gameService.leaveQueue(u1);
    gameService.leaveQueue(u2);

    // 2. Same time_control_id + is_rated, ratings 1200 and 1260 -> pairs when u2 joins later
    const join1 = gameService.joinQueue({ userId: u1, time_control_id: tcBlitz.id, is_rated: true });
    expect(join1.matched).toBe(false);
    vi.advanceTimersByTime(2000);
    const join2 = gameService.joinQueue({ userId: u2, time_control_id: tcBlitz.id, is_rated: true });
    expect(join2.matched).toBe(true);
    expect(join2.game.gameId).toBeGreaterThan(0);

    // Finish that game before testing timer-widened pairing
    gameService.resignGame({ gameId: join2.game.gameId, userId: u1 });

    // 3. Ratings 1200 vs 1350: too far initially (diff 150 > 100), must pair on timer tick after 5s!
    db.prepare(`UPDATE ratings SET rating = 1350 WHERE user_id = ? AND category = 'blitz'`).run(u2);
    const w1 = gameService.joinQueue({ userId: u1, time_control_id: tcBlitz.id, is_rated: true });
    const w2 = gameService.joinQueue({ userId: u2, time_control_id: tcBlitz.id, is_rated: true });
    expect(w1.matched).toBe(false);
    expect(w2.matched).toBe(false);

    vi.advanceTimersByTime(6000);
    expect(gameRepo.findActiveGameForUser(u1)).toBeTruthy();
    expect(gameRepo.findActiveGameForUser(u2)).toBeTruthy();
  });
});
