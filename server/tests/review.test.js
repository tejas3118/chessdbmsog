import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedReference } from '../src/db/seeds/seed_reference.js';
import { hashSessionToken } from '../src/utils/crypto.js';

let db, app, gameId, cookie, stranger;
const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const payload = {
  eval_series: [{ cp: 20, mate: null, bestmove: 'e2e4' }, { cp: 15, mate: null, bestmove: 'e7e5' }],
  white_accuracy: 99, black_accuracy: 0, classifications: [{ ply: 1, classification: 'best' }],
};
beforeEach(() => {
  db = openConnection(':memory:');
  runMigrations(db); seedReference(db);
  const user = db.prepare("INSERT INTO users (username,email,password_hash,display_name) VALUES (?,?,'hash',?)");
  const ids = ['alice', 'bob', 'eve'].map(n => Number(user.run(n, n + '@example.test', n).lastInsertRowid));
  const session = db.prepare("INSERT INTO sessions (user_id,token_hash,expires_at) VALUES (?,?,datetime('now','+1 day'))");
  session.run(ids[0], hashSessionToken('alice-token')); session.run(ids[2], hashSessionToken('eve-token'));
  cookie = 'sid=alice-token'; stranger = 'sid=eve-token';
  const tc = db.prepare('SELECT id FROM time_controls LIMIT 1').get().id;
  gameId = Number(db.prepare("INSERT INTO games (white_user_id,black_user_id,time_control_id,initial_fen,current_fen,white_time_ms,black_time_ms) VALUES (?,?,?,?,?,1000,1000)")
    .run(ids[0], ids[1], tc, fen, fen).lastInsertRowid);
  db.prepare("INSERT INTO moves (game_id,ply,san,uci,fen_after,time_spent_ms) VALUES (?,1,'e4','e2e4',?,10)").run(gameId, fen);
  db.prepare("UPDATE games SET status='finished',result='1-0',termination='resignation',ended_at=datetime('now') WHERE id=?").run(gameId);
  app = createApp({ db, enableRateLimit: false });
});
afterEach(() => db.close());
describe('game review API', () => {
  const url = () => `/api/games/${gameId}/review`;
  const post = (body, who = cookie) => request(app).post(url()).set('Cookie', who).send(body);
  it('does not offer engine reviews for variant games', async () => {
    db.prepare("UPDATE games SET variant = 'king_of_the_hill', is_rated = 0 WHERE id = ?").run(gameId);
    expect((await request(app).get(url())).status).toBe(400);
    expect((await post(payload)).status).toBe(400);
  });
  it('restricts writes and validates series and labels', async () => {
    expect((await post(payload, stranger)).status).toBe(403);
    expect((await post({ ...payload, eval_series: payload.eval_series.slice(0, 1) })).status).toBe(400);
    expect((await post({ ...payload, classifications: [{ ply: 1, classification: 'illegal' }] })).status).toBe(400);
    expect((await post({ ...payload, classifications: [{ ply: 2, classification: 'best' }] })).status).toBe(400);
  });
  it('upserts and persists classifications atomically', async () => {
    expect((await post(payload)).status).toBe(200);
    expect((await post(payload)).status).toBe(200);
    expect(db.prepare('SELECT count(*) n FROM game_reviews').get().n).toBe(1);
    expect(db.prepare('SELECT classification FROM moves WHERE game_id=?').get(gameId).classification).toBe('best');
    const saved = await request(app).get(url());
    expect(saved.body.review.eval_series).toEqual(payload.eval_series);
    expect(saved.body.review.classifications).toEqual(payload.classifications);
  });
});
