import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { hashSessionToken } from '../src/utils/crypto.js';

let tempDir;
let db;
let app;

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-p12-'));
  db = openConnection(path.join(tempDir, 'p12.db'));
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

describe('Phase 12: Clubs, Roles, Posts, and Cascade', () => {
  it('creation trigger makes owner a member, duplicate club name gives 409, and owner cannot leave', async () => {
    const owner = createUserWithCookie('owner');

    const createRes = await request(app)
      .post('/api/clubs')
      .set('Cookie', [owner.cookie])
      .send({ name: 'Tactics Masters', description: 'Daily tactics', country_code: 'US' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.club.slug).toBe('tactics-masters');
    expect(createRes.body.isMember).toBe(true);
    expect(createRes.body.myRole).toBe('owner');

    const dup = await request(app)
      .post('/api/clubs')
      .set('Cookie', [owner.cookie])
      .send({ name: 'Tactics Masters', description: 'Dup' });
    expect(dup.status).toBe(409);

    const leaveRes = await request(app)
      .post('/api/clubs/tactics-masters/leave')
      .set('Cookie', [owner.cookie]);
    expect(leaveRes.status).toBe(400);
    expect(leaveRes.body.error.code).toBe('OWNER_CANNOT_LEAVE');
  });

  it('non-member cannot read or write posts (403 CLUB_MEMBERS_ONLY), members can', async () => {
    const owner = createUserWithCookie('owner');
    const outsider = createUserWithCookie('outsider');

    await request(app)
      .post('/api/clubs')
      .set('Cookie', [owner.cookie])
      .send({ name: 'Endgame Club', description: 'Rook endgames' });

    const readDenied = await request(app)
      .get('/api/clubs/endgame-club/posts')
      .set('Cookie', [outsider.cookie]);
    expect(readDenied.status).toBe(403);
    expect(readDenied.body.error.code).toBe('CLUB_MEMBERS_ONLY');

    const writeDenied = await request(app)
      .post('/api/clubs/endgame-club/posts')
      .set('Cookie', [outsider.cookie])
      .send({ body: 'Hello!' });
    expect(writeDenied.status).toBe(403);
    expect(writeDenied.body.error.code).toBe('CLUB_MEMBERS_ONLY');

    // Join and post
    await request(app)
      .post('/api/clubs/endgame-club/join')
      .set('Cookie', [outsider.cookie]);

    const postOk = await request(app)
      .post('/api/clubs/endgame-club/posts')
      .set('Cookie', [outsider.cookie])
      .send({ body: 'Joined and ready!' });
    expect(postOk.status).toBe(201);

    const readOk = await request(app)
      .get('/api/clubs/endgame-club/posts')
      .set('Cookie', [outsider.cookie]);
    expect(readOk.status).toBe(200);
    expect(readOk.body.items).toHaveLength(1);
    expect(readOk.body.items[0].body).toBe('Joined and ready!');
  });

  it('admin cannot demote or remove owner or another admin', async () => {
    const owner = createUserWithCookie('owner');
    const admin1 = createUserWithCookie('admin1');
    const admin2 = createUserWithCookie('admin2');

    await request(app)
      .post('/api/clubs')
      .set('Cookie', [owner.cookie])
      .send({ name: 'Blitz Club', description: 'Fast games' });

    await request(app).post('/api/clubs/blitz-club/join').set('Cookie', [admin1.cookie]);
    await request(app).post('/api/clubs/blitz-club/join').set('Cookie', [admin2.cookie]);

    await request(app)
      .patch(`/api/clubs/blitz-club/members/${admin1.id}`)
      .set('Cookie', [owner.cookie])
      .send({ action: 'promote' });
    await request(app)
      .patch(`/api/clubs/blitz-club/members/${admin2.id}`)
      .set('Cookie', [owner.cookie])
      .send({ action: 'promote' });

    // Admin1 cannot demote or remove owner
    const demoteOwner = await request(app)
      .patch(`/api/clubs/blitz-club/members/${owner.id}`)
      .set('Cookie', [admin1.cookie])
      .send({ action: 'demote' });
    expect(demoteOwner.status).toBe(403);

    const removeOwner = await request(app)
      .patch(`/api/clubs/blitz-club/members/${owner.id}`)
      .set('Cookie', [admin1.cookie])
      .send({ action: 'remove' });
    expect(removeOwner.status).toBe(403);

    // Admin1 cannot demote Admin2
    const demoteAdmin2 = await request(app)
      .patch(`/api/clubs/blitz-club/members/${admin2.id}`)
      .set('Cookie', [admin1.cookie])
      .send({ action: 'demote' });
    expect(demoteAdmin2.status).toBe(403);
  });

  it('deleting a club cascades club_members and club_posts', async () => {
    const owner = createUserWithCookie('owner');
    const member = createUserWithCookie('member');

    const c = await request(app)
      .post('/api/clubs')
      .set('Cookie', [owner.cookie])
      .send({ name: 'Cascade Club', description: 'Test cascade' });
    const clubId = c.body.club.id;

    await request(app).post('/api/clubs/cascade-club/join').set('Cookie', [member.cookie]);
    await request(app)
      .post('/api/clubs/cascade-club/posts')
      .set('Cookie', [member.cookie])
      .send({ body: 'Post 1' });

    expect(db.prepare('SELECT COUNT(*) AS cnt FROM club_members WHERE club_id = ?').get(clubId).cnt).toBe(2);
    expect(db.prepare('SELECT COUNT(*) AS cnt FROM club_posts WHERE club_id = ?').get(clubId).cnt).toBe(1);

    db.prepare('DELETE FROM clubs WHERE id = ?').run(clubId);

    expect(db.prepare('SELECT COUNT(*) AS cnt FROM club_members WHERE club_id = ?').get(clubId).cnt).toBe(0);
    expect(db.prepare('SELECT COUNT(*) AS cnt FROM club_posts WHERE club_id = ?').get(clubId).cnt).toBe(0);
  });
});
