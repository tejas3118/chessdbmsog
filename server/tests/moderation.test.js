import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { seedReference } from '../src/db/seeds/seed_reference.js';
import { hashSessionToken } from '../src/utils/crypto.js';

let db, app, ids;
const cookie = name => 'sid=' + name;
const auth = (req, name) => req.set('Cookie', cookie(name));
beforeEach(() => {
  db = openConnection(':memory:'); runMigrations(db); seedReference(db);
  const insert = db.prepare("INSERT INTO users(username,email,password_hash,display_name,role) VALUES (?,?,'hash',?,?)");
  ids = {};
  for (const [name, role] of [['alice','user'],['bob','user'],['mod','moderator'],['admin','admin']]) {
    ids[name] = Number(insert.run(name, name+'@example.test', name, role).lastInsertRowid);
    db.prepare("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES (?,?,datetime('now','+1 day'))")
      .run(ids[name], hashSessionToken(name));
  }
  app = createApp({ db, enableRateLimit: false });
});
afterEach(() => { app.locals.services.gameService.cleanupTimers(); db.close(); });
const report = () => auth(request(app).post('/api/reports'), 'alice')
  .send({ reported_username: 'bob', reason: 'cheating', details: 'Review this player.' });

describe('moderation', () => {
  it('enforces role boundaries and daily report limits', async () => {
    for (const path of ['/api/admin/reports','/api/admin/stats','/api/admin/users'])
      expect((await auth(request(app).get(path), 'alice')).status).toBe(403);
    expect((await auth(request(app).get('/api/admin/stats'), 'mod')).status).toBe(403);
    expect((await auth(request(app).get('/api/admin/reports'), 'mod')).status).toBe(200);
    expect((await auth(request(app).post('/api/reports'), 'alice')
      .send({ reported_username:'alice', reason:'other', details:'self' })).status).toBe(400);
    for (let i=0;i<5;i++) expect((await report()).status).toBe(200);
    expect((await report()).status).toBe(429);
  });
  it('bans atomically, revokes sessions, aborts games without rating changes and disconnects', async () => {
    const service = app.locals.services.gameService;
    const disconnect = vi.fn();
    service.setIo({ in: () => ({ disconnectSockets: disconnect }), to: () => ({ to: () => ({ emit: () => {} }) }) });
    const tc = db.prepare('SELECT * FROM time_controls LIMIT 1').get();
    const game = service.startNewGame({ whiteUserId: ids.alice, blackUserId: ids.bob, timeControl: tc, isRated: true });
    const r = await report();
    expect((await auth(request(app).post(`/api/admin/reports/${r.body.id}/resolve`), 'mod').send({ action:'ban' })).status).toBe(200);
    expect(db.prepare('SELECT account_status FROM users WHERE id=?').get(ids.bob).account_status).toBe('banned');
    expect(db.prepare('SELECT status FROM games WHERE id=?').get(game.gameId).status).toBe('aborted');
    expect(db.prepare('SELECT COUNT(*) n FROM rating_history').get().n).toBe(0);
    expect(service._activeGames.has(game.gameId)).toBe(false);
    expect(disconnect).toHaveBeenCalledWith(true);
    expect((await auth(request(app).get('/api/users/me'), 'bob')).status).toBe(401);
    const row = db.prepare('SELECT * FROM reports WHERE id=?').get(r.body.id);
    expect(row.status).toBe('actioned'); expect(row.reviewed_by).toBe(ids.mod); expect(row.reviewed_at).toBeTruthy();
  });
  it('syncs staff roles and prevents self changes', async () => {
    const change = (id, role) => auth(request(app).post(`/api/admin/users/${id}/role`), 'admin').send({ role });
    expect((await change(ids.admin, 'user')).status).toBe(400);
    expect((await change(ids.alice, 'moderator')).status).toBe(200);
    expect(db.prepare('SELECT permissions FROM staff_profiles WHERE user_id=?').get(ids.alice).permissions).toContain('review_reports');
    expect((await change(ids.alice, 'user')).status).toBe(200);
    expect(db.prepare('SELECT * FROM staff_profiles WHERE user_id=?').get(ids.alice)).toBeUndefined();
  });
  it('returns hand-computed aggregates', async () => {
    const tc = db.prepare('SELECT * FROM time_controls LIMIT 1').get();
    const game = app.locals.services.gameService.startNewGame({ whiteUserId:ids.alice, blackUserId:ids.bob, timeControl:tc, isRated:true });
    app.locals.services.gameService.finishGame(game.gameId, { result:'1-0', termination:'resignation' });
    db.prepare("INSERT INTO puzzles(id,fen,moves_uci,rating,rating_deviation,popularity,nb_plays) VALUES ('p1','fen','e2e4',1200,50,0,2)").run();
    const theme = Number(db.prepare("INSERT INTO themes(name) VALUES ('fork')").run().lastInsertRowid);
    db.prepare('INSERT INTO puzzle_themes(puzzle_id,theme_id) VALUES (?,?)').run('p1', theme);
    const attempt = db.prepare('INSERT INTO puzzle_attempts(user_id,puzzle_id,solved,time_ms,rating_before,rating_after) VALUES (?,?,?,?,?,?)');
    attempt.run(ids.alice,'p1',1,100,1200,1210);
    attempt.run(ids.bob,'p1',0,100,1200,1190);
    const { body: s, status } = await auth(request(app).get('/api/admin/stats'), 'admin');
    expect(status).toBe(200);
    expect(s.outcomes).toEqual({ total:1, white_wins:1, black_wins:0, draws:0 });
    expect(s.registrations[0].count).toBe(4);
    expect(s.gameTypes).toEqual([{ type:'human', count:1 }]);
    expect(s.averageLength[0].average_moves).toBe(0);
    expect(s.topPlayers).toHaveLength(2);
    expect(s.ratings.reduce((n,r) => n+r.count,0)).toBe(12);
    expect(s.puzzlesByTheme).toEqual([{ name:'fork', attempts:2, solved:1, success_percent:50 }]);
  });
  it('records warnings and prevents resolving twice', async () => {
    const r = await report();
    const resolve = () => auth(request(app).post(`/api/admin/reports/${r.body.id}/resolve`), 'mod').send({ action:'warn' });
    expect((await resolve()).status).toBe(200);
    expect((await resolve()).status).toBe(409);
    expect(db.prepare("SELECT type FROM notifications WHERE user_id=?").get(ids.bob).type).toBe('moderation:warning');
  });
});
