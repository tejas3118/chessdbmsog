import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';

let tempDir;
let db;

function insertUser(username, email = `${username}@example.com`) {
  const res = db
    .prepare(
      `INSERT INTO users (username, email, password_hash, display_name)
       VALUES (?, ?, 'hash', ?)`
    )
    .run(username, email, username);
  return Number(res.lastInsertRowid);
}

function insertTimeControl(label = '10 min', timeClass = 'rapid', base = 600, inc = 0) {
  const res = db
    .prepare(
      `INSERT INTO time_controls (label, time_class, base_seconds, increment_seconds)
       VALUES (?, ?, ?, ?)`
    )
    .run(label, timeClass, base, inc);
  return Number(res.lastInsertRowid);
}

function insertBot(name = 'EasyBot', elo = 400) {
  const cat = db.prepare(`INSERT INTO bot_categories (name) VALUES ('Beginner')`).run();
  const res = db
    .prepare(`INSERT INTO bots (category_id, name, elo) VALUES (?, ?, ?)`)
    .run(Number(cat.lastInsertRowid), name, elo);
  return Number(res.lastInsertRowid);
}

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-schema-'));
  const dbPath = path.join(tempDir, 'test.db');
  db = openConnection(dbPath);
  runMigrations(db);
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('SQLite schema constraints, triggers, and views', () => {
  it('enforces foreign keys', () => {
    expect(() =>
      db
        .prepare(
          `INSERT INTO sessions (user_id, token_hash, expires_at)
           VALUES (9999, 'tok', datetime('now', '+1 day'))`
        )
        .run()
    ).toThrow(/FOREIGN KEY constraint failed/);
  });

  it('auto-creates 4 ratings and 1 user_preferences row on user insert', () => {
    const userId = insertUser('alice');

    const ratings = db
      .prepare('SELECT category, rating FROM ratings WHERE user_id = ? ORDER BY category')
      .all(userId);
    expect(ratings).toEqual([
      { category: 'blitz', rating: 1200 },
      { category: 'bullet', rating: 1200 },
      { category: 'puzzle', rating: 1200 },
      { category: 'rapid', rating: 1200 },
    ]);

    const prefs = db
      .prepare('SELECT user_id, board_theme, piece_set FROM user_preferences WHERE user_id = ?')
      .get(userId);
    expect(prefs).toEqual({
      user_id: userId,
      board_theme: 'green',
      piece_set: 'neo',
    });
  });

  it('rejects finished game without result/termination/ended_at', () => {
    const u1 = insertUser('u1');
    const u2 = insertUser('u2');
    const tc = insertTimeControl();
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    expect(() =>
      db
        .prepare(
          `INSERT INTO games (white_user_id, black_user_id, time_control_id, status, initial_fen, current_fen, white_time_ms, black_time_ms)
           VALUES (?, ?, ?, 'finished', ?, ?, 600000, 600000)`
        )
        .run(u1, u2, tc, fen, fen)
    ).toThrow(/CHECK constraint failed/);
  });

  it('rejects human game with same white and black user', () => {
    const u1 = insertUser('same');
    const tc = insertTimeControl();
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    expect(() =>
      db
        .prepare(
          `INSERT INTO games (white_user_id, black_user_id, time_control_id, initial_fen, current_fen, white_time_ms, black_time_ms)
           VALUES (?, ?, ?, ?, ?, 600000, 600000)`
        )
        .run(u1, u1, tc, fen, fen)
    ).toThrow(/CHECK constraint failed/);
  });

  it('rejects bot game with both white and black users set', () => {
    const u1 = insertUser('p1');
    const u2 = insertUser('p2');
    const botId = insertBot();
    const tc = insertTimeControl();
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    expect(() =>
      db
        .prepare(
          `INSERT INTO games (white_user_id, black_user_id, bot_id, is_rated, time_control_id, initial_fen, current_fen, white_time_ms, black_time_ms)
           VALUES (?, ?, ?, 0, ?, ?, ?, 600000, 600000)`
        )
        .run(u1, u2, botId, tc, fen, fen)
    ).toThrow(/CHECK constraint failed/);
  });

  it('rejects inserting moves into a finished game', () => {
    const u1 = insertUser('m1');
    const u2 = insertUser('m2');
    const tc = insertTimeControl();
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    const game = db
      .prepare(
        `INSERT INTO games (white_user_id, black_user_id, time_control_id, status, result, termination, ended_at, initial_fen, current_fen, white_time_ms, black_time_ms)
         VALUES (?, ?, ?, 'finished', '1-0', 'resignation', datetime('now'), ?, ?, 600000, 600000)`
      )
      .run(u1, u2, tc, fen, fen);

    expect(() =>
      db
        .prepare(
          `INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms)
           VALUES (?, 1, 'e4', 'e2e4', ?, 1000)`
        )
        .run(Number(game.lastInsertRowid), fen)
    ).toThrow(/Cannot insert move into non-active game/);
  });

  it('rejects reversed duplicate friendship', () => {
    const u1 = insertUser('f1');
    const u2 = insertUser('f2');

    db.prepare(`INSERT INTO friendships (requester_id, addressee_id) VALUES (?, ?)`).run(u1, u2);
    expect(() =>
      db.prepare(`INSERT INTO friendships (requester_id, addressee_id) VALUES (?, ?)`).run(u2, u1)
    ).toThrow(/UNIQUE constraint failed/);
  });

  it('automatically adds club owner as owner in club_members', () => {
    const ownerId = insertUser('clubowner');
    const club = db
      .prepare(
        `INSERT INTO clubs (slug, name, description, owner_id)
         VALUES ('tactics-club', 'Tactics Club', 'Tactics', ?)`
      )
      .run(ownerId);

    const member = db
      .prepare('SELECT role FROM club_members WHERE club_id = ? AND user_id = ?')
      .get(Number(club.lastInsertRowid), ownerId);
    expect(member).toEqual({ role: 'owner' });
  });

  it('rejects tournament_games referencing a player not in tournament_players', () => {
    const host = insertUser('td');
    const p1 = insertUser('tp1');
    const p2 = insertUser('tp2');
    const outsider = insertUser('outsider');
    const tc = insertTimeControl();
    const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

    const t = db
      .prepare(
        `INSERT INTO tournaments (title, format, time_control_id, max_players, start_at, created_by)
         VALUES ('Arena', 'arena', ?, 16, datetime('now'), ?)`
      )
      .run(tc, host);
    const tid = Number(t.lastInsertRowid);

    db.prepare('INSERT INTO tournament_players (tournament_id, user_id) VALUES (?, ?)').run(tid, p1);
    db.prepare('INSERT INTO tournament_players (tournament_id, user_id) VALUES (?, ?)').run(tid, p2);

    const g = db
      .prepare(
        `INSERT INTO games (white_user_id, black_user_id, time_control_id, initial_fen, current_fen, white_time_ms, black_time_ms)
         VALUES (?, ?, ?, ?, ?, 600000, 600000)`
      )
      .run(p1, outsider, tc, fen, fen);

    expect(() =>
      db
        .prepare(
          `INSERT INTO tournament_games (game_id, tournament_id, round, white_user_id, black_user_id)
           VALUES (?, ?, 1, ?, ?)`
        )
        .run(Number(g.lastInsertRowid), tid, p1, outsider)
    ).toThrow(/FOREIGN KEY constraint failed/);
  });

  it('v_leaderboard ranks ties equally and skips non-active users', () => {
    const a = insertUser('l1');
    const b = insertUser('l2');
    const c = insertUser('l3');
    const banned = insertUser('banned');

    db.prepare(`UPDATE ratings SET rating = 1500 WHERE user_id IN (?, ?) AND category = 'rapid'`).run(a, b);
    db.prepare(`UPDATE ratings SET rating = 1400 WHERE user_id = ? AND category = 'rapid'`).run(c);
    db.prepare(`UPDATE ratings SET rating = 2000 WHERE user_id = ? AND category = 'rapid'`).run(banned);
    db.prepare(`UPDATE users SET account_status = 'banned' WHERE id = ?`).run(banned);

    const rows = db
      .prepare(`SELECT username, rating, rank FROM v_leaderboard WHERE category = 'rapid' ORDER BY rank, username`)
      .all();

    expect(rows).toEqual([
      { username: 'l1', rating: 1500, rank: 1 },
      { username: 'l2', rating: 1500, rank: 1 },
      { username: 'l3', rating: 1400, rank: 3 },
    ]);
  });
});
