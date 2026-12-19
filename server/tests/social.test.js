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
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-p10-'));
  db = openConnection(path.join(tempDir, 'p10.db'));
  runMigrations(db);
  seedReference(db);
  app = createApp({ db, enableRateLimit: false });
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

function createUserWithCookie(username, status = 'active') {
  const res = db
    .prepare(
      `INSERT INTO users (username, email, password_hash, display_name, account_status)
       VALUES (?, ?, 'hash', ?, ?)`
    )
    .run(username, `${username}@x.com`, username, status);
  const id = Number(res.lastInsertRowid);
  const tok = `tok_${username}`;
  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, expires_at)
     VALUES (?, ?, datetime('now', '+1 day'))`
  ).run(id, hashSessionToken(tok));
  return { id, username, cookie: `sid=${tok}` };
}

describe('Phase 10: Friends, Notifications, Messages, User Search', () => {
  it('handles duplicate requests, 24h cooldown on decline, and auto-accept on mutual request', async () => {
    const alice = createUserWithCookie('alice');
    const bob = createUserWithCookie('bob');
    const carol = createUserWithCookie('carol');

    // Alice -> Bob
    const req1 = await request(app)
      .post('/api/friends/request')
      .set('Cookie', [alice.cookie])
      .send({ username: 'bob' });
    expect(req1.status).toBe(201);

    // Duplicate Alice -> Bob
    const dup = await request(app)
      .post('/api/friends/request')
      .set('Cookie', [alice.cookie])
      .send({ username: 'bob' });
    expect(dup.status).toBe(409);

    // Mutual: Bob -> Alice auto-accepts!
    const autoAcc = await request(app)
      .post('/api/friends/request')
      .set('Cookie', [bob.cookie])
      .send({ username: 'alice' });
    expect(autoAcc.status).toBe(200);
    expect(autoAcc.body.autoAccepted).toBe(true);

    // Alice -> Carol, Carol declines, Alice cannot re-request within 24h
    const reqC = await request(app)
      .post('/api/friends/request')
      .set('Cookie', [alice.cookie])
      .send({ username: 'carol' });
    const fId = reqC.body.friendship.id;

    const dec = await request(app)
      .post(`/api/friends/${fId}/decline`)
      .set('Cookie', [carol.cookie]);
    expect(dec.status).toBe(200);

    const retryTooSoon = await request(app)
      .post('/api/friends/request')
      .set('Cookie', [alice.cookie])
      .send({ username: 'carol' });
    expect(retryTooSoon.status).toBe(429);
  });

  it('blocks non-friends from messaging or direct-challenging', async () => {
    const alice = createUserWithCookie('alice');
    const stranger = createUserWithCookie('stranger');

    const msgRes = await request(app)
      .post('/api/messages')
      .set('Cookie', [alice.cookie])
      .send({ recipient: 'stranger', body: 'hi' });
    expect(msgRes.status).toBe(403);
    expect(msgRes.body.error.code).toBe('NOT_FRIENDS');

    const getMsgRes = await request(app)
      .get('/api/messages/stranger')
      .set('Cookie', [alice.cookie]);
    expect(getMsgRes.status).toBe(403);

    const chRes = await request(app)
      .post('/api/challenges')
      .set('Cookie', [alice.cookie])
      .send({ time_control_id: 1, is_rated: true, target_user_id: stranger.id });
    expect(chRes.status).toBe(403);
    expect(chRes.body.error.code).toBe('NOT_FRIENDS');
  });

  it('tracks unread notification counts and stores raw HTML in messages without stripping/executing', async () => {
    const alice = createUserWithCookie('alice');
    const bob = createUserWithCookie('bob');

    // Become friends via request + accept
    const r = await request(app)
      .post('/api/friends/request')
      .set('Cookie', [alice.cookie])
      .send({ username: 'bob' });
    await request(app)
      .post(`/api/friends/${r.body.friendship.id}/accept`)
      .set('Cookie', [bob.cookie]);

    // Bob has 1 unread notification (friend_request), Alice has 1 (friend_accepted)
    const bobNotifs1 = await request(app)
      .get('/api/notifications')
      .set('Cookie', [bob.cookie]);
    expect(bobNotifs1.status).toBe(200);
    expect(bobNotifs1.body.unreadCount).toBe(1);

    // Alice sends HTML payload to Bob
    const rawHtml = '<script>alert("xss")</script><b>hello</b>';
    const sendRes = await request(app)
      .post('/api/messages')
      .set('Cookie', [alice.cookie])
      .send({ recipient: 'bob', body: rawHtml });
    expect(sendRes.status).toBe(201);
    expect(sendRes.body.message.body).toBe(rawHtml);

    // Bob now has 2 unread notifications
    const bobNotifs2 = await request(app)
      .get('/api/notifications')
      .set('Cookie', [bob.cookie]);
    expect(bobNotifs2.body.unreadCount).toBe(2);

    // Mark all read
    const readRes = await request(app)
      .post('/api/notifications/read')
      .set('Cookie', [bob.cookie])
      .send({});
    expect(readRes.status).toBe(200);
    expect(readRes.body.unreadCount).toBe(0);

    // Bob reads conversation
    const conv = await request(app)
      .get('/api/messages/alice')
      .set('Cookie', [bob.cookie]);
    expect(conv.status).toBe(200);
    expect(conv.body.messages[0].body).toBe(rawHtml);
  });

  it('user search returns prefix matches excluding banned/closed accounts', async () => {
    createUserWithCookie('alex');
    createUserWithCookie('alice');
    createUserWithCookie('al_banned', 'banned');
    createUserWithCookie('al_closed', 'closed');

    const res = await request(app).get('/api/users/search?q=al');
    expect(res.status).toBe(200);
    expect(res.body.users.map((u) => u.username)).toEqual(['alex', 'alice']);
  });
});
