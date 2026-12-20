import { afterAll, beforeAll, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { env } from '../src/config/env.js';

let db, app;
beforeAll(() => {
  db = openConnection(':memory:'); runMigrations(db);
  db.prepare("INSERT INTO users(username,email,password_hash,display_name) VALUES ('owner','owner@example.test','hash','Owner')").run();
  db.prepare("INSERT INTO clubs(slug,name,description,owner_id) VALUES ('test','Test','Test',1)").run();
  app = createApp({ db, enableRateLimit: false });
});
afterAll(() => { app?.locals.services.gameService.cleanupTimers(); db?.close(); });

const protectedRoutes = [
  ['post','/api/auth/logout'], ['post','/api/auth/logout-all'],
  ['get','/api/users/me'], ['patch','/api/users/me'], ['patch','/api/users/me/preferences'],
  ['patch','/api/users/me/password'], ['patch','/api/users/me/email'], ['delete','/api/users/me'],
  ['post','/api/challenges'], ['post','/api/challenges/1/accept'], ['post','/api/challenges/1/cancel'],
  ...['bot','1/bot-move','1/bot-reply','1/bot-undo','1/resign','1/review'].map(p => ['post','/api/games/'+p]),
  ['get','/api/friends'], ['get','/api/friends/requests'], ['post','/api/friends/request'],
  ['post','/api/friends/1/accept'], ['post','/api/friends/1/decline'], ['delete','/api/friends/1'],
  ['get','/api/messages/player'], ['post','/api/messages'], ['get','/api/notifications'],
  ['post','/api/notifications/read'], ['get','/api/puzzles/stats'],
  ['post','/api/clubs'], ['post','/api/clubs/test/join'], ['post','/api/clubs/test/leave'],
  ['patch','/api/clubs/test'], ['patch','/api/clubs/test/members/1'],
  ['post','/api/reports'], ['get','/api/admin/reports'], ['post','/api/admin/reports/1/resolve'],
  ['get','/api/admin/stats'], ['get','/api/admin/users'], ['post','/api/admin/users/1/role'],
  ['get','/api/mod/health'],
];
it.each(protectedRoutes)('%s %s rejects unauthenticated requests', async (method, path) => {
  const response = await request(app)[method](path).send({});
  expect(response.status).toBe(401);
  expect(response.body.error).toMatchObject({ code: 'UNAUTHORIZED' });
});
it.each([['get','/api/clubs/test/posts'], ['post','/api/clubs/test/posts'], ['delete','/api/clubs/test/posts/1']])(
  '%s %s rejects nonmembers', async (method, path) => {
    const response = await request(app)[method](path).send({});
    expect(response.status).toBe(403);
  }
);

it('sets security headers, restricts CORS and rate-limits authentication', async () => {
  const limited = createApp({ db });
  const allowed = await request(limited).get('/api/health').set('Origin', env.CLIENT_ORIGIN);
  expect(allowed.headers['x-content-type-options']).toBe('nosniff');
  expect(allowed.headers['access-control-allow-origin']).toBe(env.CLIENT_ORIGIN);
  const other = await request(limited).get('/api/health').set('Origin', 'https://untrusted.example');
  expect(other.headers['access-control-allow-origin']).not.toBe('https://untrusted.example');
  let last;
  for (let i = 0; i < 11; i++) {
    last = await request(limited).post('/api/auth/login').send({ usernameOrEmail:'missing', password:'invalid' });
  }
  expect(last.status).toBe(429);
  expect(last.body.error.code).toBe('RATE_LIMITED');
});
