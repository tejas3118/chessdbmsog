import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { openConnection } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';

let tempDir;
let db;
let app;

function extractSid(res) {
  const setCookie = res.headers['set-cookie'] || [];
  const sidCookie = setCookie.find((c) => c.startsWith('sid='));
  if (!sidCookie) return null;
  return sidCookie.split(';')[0].slice(4);
}

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-auth-'));
  db = openConnection(path.join(tempDir, 'test.db'));
  runMigrations(db);
  app = createApp({ db, enableRateLimit: false });
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('Auth & Users API', () => {
  it('registers a user, sets httpOnly cookie, and /api/users/me works without leaking password_hash', async () => {
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'alice_1',
        email: 'alice@example.com',
        password: 'Password123',
        skill_level: 'advanced',
      });

    expect(regRes.status).toBe(201);
    expect(regRes.body.user.username).toBe('alice_1');
    expect(JSON.stringify(regRes.body)).not.toContain('password_hash');

    const setCookie = regRes.headers['set-cookie'].join(';');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');

    const token = extractSid(regRes);
    expect(token).toBeTruthy();

    // Stored token_hash must differ from raw cookie value
    const sessionRow = db.prepare('SELECT token_hash FROM sessions LIMIT 1').get();
    expect(sessionRow.token_hash).not.toBe(token);
    expect(sessionRow.token_hash).toHaveLength(64);

    // /me returns user + ratings (1600 for advanced) + preferences
    const meRes = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`sid=${token}`]);

    expect(meRes.status).toBe(200);
    expect(JSON.stringify(meRes.body)).not.toContain('password_hash');
    const rapid = meRes.body.ratings.find((r) => r.category === 'rapid');
    expect(rapid.rating).toBe(1600);
    expect(meRes.body.preferences.board_theme).toBe('green');
  });

  it('returns 409 with distinct codes for duplicate username and duplicate email', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password1',
    });

    const dupUser = await request(app).post('/api/auth/register').send({
      username: 'ALICE',
      email: 'other@example.com',
      password: 'Password1',
    });
    expect(dupUser.status).toBe(409);
    expect(dupUser.body.error.code).toBe('USERNAME_TAKEN');

    const dupEmail = await request(app).post('/api/auth/register').send({
      username: 'bob',
      email: 'ALICE@example.com',
      password: 'Password1',
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error.code).toBe('EMAIL_TAKEN');
  });

  it('returns identical 401 for unknown user, wrong password, and SQL injection attempt', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password1',
    });

    const unknownRes = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'nobody',
      password: 'Password1',
    });
    const wrongPwRes = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'alice',
      password: 'WrongPassword1',
    });
    const sqliRes = await request(app).post('/api/auth/login').send({
      usernameOrEmail: "alice' OR '1'='1",
      password: "' OR '1'='1",
    });

    expect(unknownRes.status).toBe(401);
    expect(wrongPwRes.status).toBe(401);
    expect(sqliRes.status).toBe(401);
    expect(unknownRes.body).toEqual(wrongPwRes.body);
    expect(sqliRes.body).toEqual(wrongPwRes.body);
  });

  it('logout-all invalidates a second active session', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'alice',
      email: 'alice@example.com',
      password: 'Password1',
    });
    const sid1 = extractSid(reg);

    const login2 = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'alice',
      password: 'Password1',
    });
    const sid2 = extractSid(login2);

    const outAll = await request(app)
      .post('/api/auth/logout-all')
      .set('Cookie', [`sid=${sid1}`]);
    expect(outAll.status).toBe(200);

    const me2 = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`sid=${sid2}`]);
    expect(me2.status).toBe(401);
  });

  it('rejects banned and closed accounts on login and /me', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'baduser',
      email: 'bad@example.com',
      password: 'Password1',
    });
    const sid = extractSid(reg);

    db.prepare(`UPDATE users SET account_status = 'banned' WHERE username = 'baduser'`).run();

    const bannedLogin = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'baduser',
      password: 'Password1',
    });
    expect(bannedLogin.status).toBe(403);

    const bannedMe = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`sid=${sid}`]);
    expect(bannedMe.status).toBe(401);

    // Closed account via DELETE /api/users/me
    const reg2 = await request(app).post('/api/auth/register').send({
      username: 'closing',
      email: 'close@example.com',
      password: 'Password1',
    });
    const sid2 = extractSid(reg2);

    const delRes = await request(app)
      .delete('/api/users/me')
      .set('Cookie', [`sid=${sid2}`])
      .send({ password: 'Password1' });
    expect(delRes.status).toBe(200);

    const closedLogin = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'closing',
      password: 'Password1',
    });
    expect(closedLogin.status).toBe(403);

    const pubRes = await request(app).get('/api/users/closing');
    expect(pubRes.status).toBe(404);
  });

  it('enforces requireRole: 403 for normal user, 200 for moderator/admin', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'normal',
      email: 'normal@example.com',
      password: 'Password1',
    });
    const sid = extractSid(reg);

    const forbidden = await request(app)
      .get('/api/mod/health')
      .set('Cookie', [`sid=${sid}`]);
    expect(forbidden.status).toBe(403);

    db.prepare(`UPDATE users SET role = 'moderator' WHERE username = 'normal'`).run();
    const allowed = await request(app)
      .get('/api/mod/health')
      .set('Cookie', [`sid=${sid}`]);
    expect(allowed.status).toBe(200);
    expect(allowed.body.role).toBe('moderator');
  });

  it('public profile hides email/role and increments profile_views for non-owner', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'carol',
      email: 'carol@example.com',
      password: 'Password1',
      skill_level: 'beginner',
    });
    const sid = extractSid(reg);

    // Owner view does not increment
    const ownerView = await request(app)
      .get('/api/users/carol')
      .set('Cookie', [`sid=${sid}`]);
    expect(ownerView.status).toBe(200);
    expect(ownerView.body.user.profile_views).toBe(0);
    expect(ownerView.body.user.email).toBeUndefined();
    expect(ownerView.body.user.role).toBeUndefined();
    expect(ownerView.body.ratings.find((r) => r.category === 'blitz').rating).toBe(800);

    // Guest view increments profile_views
    const guestView = await request(app).get('/api/users/carol');
    expect(guestView.status).toBe(200);
    expect(guestView.body.user.profile_views).toBe(1);
  });

  it('updates profile, preferences, password (revoking other sessions), and email', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'dave',
      email: 'dave@example.com',
      password: 'Password1',
    });
    const sid1 = extractSid(reg);

    const login2 = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'dave',
      password: 'Password1',
    });
    const sid2 = extractSid(login2);

    const prof = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid1}`])
      .send({ display_name: 'GM Dave', country_code: 'US', bio: 'Hello!' });
    expect(prof.status).toBe(200);
    expect(prof.body.user.display_name).toBe('GM Dave');

    const prefs = await request(app)
      .patch('/api/users/me/preferences')
      .set('Cookie', [`sid=${sid1}`])
      .send({ board_theme: 'wood', show_legal_moves: false });
    expect(prefs.status).toBe(200);
    expect(prefs.body.preferences.board_theme).toBe('wood');
    expect(prefs.body.preferences.show_legal_moves).toBe(0);

    const pw = await request(app)
      .patch('/api/users/me/password')
      .set('Cookie', [`sid=${sid1}`])
      .send({ currentPassword: 'Password1', newPassword: 'NewPassword2' });
    expect(pw.status).toBe(200);

    // sid1 still valid, sid2 revoked
    expect((await request(app).get('/api/users/me').set('Cookie', [`sid=${sid1}`])).status).toBe(200);
    expect((await request(app).get('/api/users/me').set('Cookie', [`sid=${sid2}`])).status).toBe(401);

    const em = await request(app)
      .patch('/api/users/me/email')
      .set('Cookie', [`sid=${sid1}`])
      .send({ newEmail: 'dave2@example.com', password: 'NewPassword2' });
    expect(em.status).toBe(200);
    expect(em.body.user.email).toBe('dave2@example.com');
  });

  it('seeds bullet, blitz, rapid to 800/1200/1600 by skill_level while keeping puzzle at 1200', async () => {
    const cases = [
      { level: 'beginner', expected: 800 },
      { level: 'intermediate', expected: 1200 },
      { level: 'advanced', expected: 1600 },
    ];

    for (const c of cases) {
      const reg = await request(app).post('/api/auth/register').send({
        username: `user_${c.level}`,
        email: `${c.level}@example.com`,
        password: 'Password1',
        skill_level: c.level,
      });
      expect(reg.status).toBe(201);
      const sid = extractSid(reg);
      const me = await request(app)
        .get('/api/users/me')
        .set('Cookie', [`sid=${sid}`]);
      expect(me.status).toBe(200);

      const byCat = Object.fromEntries(me.body.ratings.map((r) => [r.category, r.rating]));
      expect(byCat.bullet).toBe(c.expected);
      expect(byCat.blitz).toBe(c.expected);
      expect(byCat.rapid).toBe(c.expected);
      expect(byCat.puzzle).toBe(1200);
    }
  });

  it('after login, stored sessions.token_hash differs from and is not a plain copy of sid cookie', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'hashcheck',
      email: 'hashcheck@example.com',
      password: 'Password1',
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'hashcheck',
      password: 'Password1',
    });
    expect(loginRes.status).toBe(200);
    const sid = extractSid(loginRes);
    expect(sid).toBeTruthy();

    const rows = db.prepare('SELECT token_hash FROM sessions ORDER BY id DESC LIMIT 1').all();
    expect(rows).toHaveLength(1);
    const stored = rows[0].token_hash;
    expect(stored).not.toBe(sid);
    expect(stored.toLowerCase()).not.toBe(sid.toLowerCase());
    expect(stored).toMatch(/^[a-f0-9]{64}$/);
  });

  it('DELETE /api/users/me requires correct password, sets account_status=closed, and revokes all sessions', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'closetest',
      email: 'closetest@example.com',
      password: 'Password1',
    });
    const sid1 = extractSid(reg);
    const login2 = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'closetest',
      password: 'Password1',
    });
    const sid2 = extractSid(login2);

    // Wrong password returns 401 and changes nothing
    const badDel = await request(app)
      .delete('/api/users/me')
      .set('Cookie', [`sid=${sid1}`])
      .send({ password: 'WrongPassword1' });
    expect(badDel.status).toBe(401);

    const stillActive = db
      .prepare(`SELECT account_status FROM users WHERE username = 'closetest'`)
      .get();
    expect(stillActive.account_status).toBe('active');
    expect(
      (await request(app).get('/api/users/me').set('Cookie', [`sid=${sid1}`])).status
    ).toBe(200);

    // Correct password sets closed and revokes all sessions
    const okDel = await request(app)
      .delete('/api/users/me')
      .set('Cookie', [`sid=${sid1}`])
      .send({ password: 'Password1' });
    expect(okDel.status).toBe(200);

    const closedRow = db
      .prepare(`SELECT account_status FROM users WHERE username = 'closetest'`)
      .get();
    expect(closedRow.account_status).toBe('closed');

    const activeSessions = db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE u.username = 'closetest' AND s.revoked_at IS NULL`
      )
      .get().cnt;
    expect(activeSessions).toBe(0);

    expect(
      (await request(app).get('/api/users/me').set('Cookie', [`sid=${sid1}`])).status
    ).toBe(401);
    expect(
      (await request(app).get('/api/users/me').set('Cookie', [`sid=${sid2}`])).status
    ).toBe(401);

    const loginAfterClose = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'closetest',
      password: 'Password1',
    });
    expect(loginAfterClose.status).toBe(403);
  });

  it('saves sound_volume, allow_premoves, and auto_queen preferences and persists across logout/login', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'prefuser',
      email: 'prefuser@example.com',
      password: 'Password1',
    });
    expect(reg.status).toBe(201);
    const sid = extractSid(reg);

    const patch = await request(app)
      .patch('/api/users/me/preferences')
      .set('Cookie', [`sid=${sid}`])
      .send({
        play_sounds: false,
        sound_volume: 35,
        allow_premoves: true,
        auto_queen: false,
      });
    expect(patch.status).toBe(200);
    expect(patch.body.preferences.play_sounds).toBe(0);
    expect(patch.body.preferences.sound_volume).toBe(35);
    expect(patch.body.preferences.allow_premoves).toBe(1);
    expect(patch.body.preferences.auto_queen).toBe(0);

    await request(app).post('/api/auth/logout').set('Cookie', [`sid=${sid}`]);

    const login = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'prefuser',
      password: 'Password1',
    });
    expect(login.status).toBe(200);
    const sid2 = extractSid(login);
    const me = await request(app).get('/api/users/me').set('Cookie', [`sid=${sid2}`]);
    expect(me.status).toBe(200);
    expect(me.body.preferences.sound_volume).toBe(35);
    expect(me.body.preferences.allow_premoves).toBe(1);
    expect(me.body.preferences.auto_queen).toBe(0);
  });

  it('sets 30-day Max-Age when rememberMe is true and session cookie when false', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'remuser',
      email: 'remuser@example.com',
      password: 'Password1',
    });

    const resTrue = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'remuser',
      password: 'Password1',
      rememberMe: true,
    });
    expect(resTrue.status).toBe(200);
    const cookieTrue = resTrue.headers['set-cookie']?.join(';') || '';
    expect(cookieTrue).toMatch(/Max-Age=2592000/i);
    expect(cookieTrue).toMatch(/HttpOnly/i);
    expect(cookieTrue).toMatch(/SameSite=Lax/i);

    const resFalse = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'remuser',
      password: 'Password1',
      rememberMe: false,
    });
    expect(resFalse.status).toBe(200);
    const cookieFalse = resFalse.headers['set-cookie']?.join(';') || '';
    expect(cookieFalse).not.toMatch(/Max-Age=/i);
    expect(cookieFalse).toMatch(/HttpOnly/i);
    expect(cookieFalse).toMatch(/SameSite=Lax/i);
  });

  it('lists 8 coaches and persists coach_id, coach_voice, coach_autosave across logout/login', async () => {
    const listRes = await request(app).get('/api/users/coaches');
    expect(listRes.status).toBe(200);
    expect(listRes.body.coaches).toHaveLength(8);

    const reg = await request(app).post('/api/auth/register').send({
      username: 'coachuser',
      email: 'coachuser@example.com',
      password: 'Password1',
    });
    const sid = extractSid(reg);

    const patch = await request(app)
      .patch('/api/users/me/preferences')
      .set('Cookie', [`sid=${sid}`])
      .send({ coach_id: 4, coach_voice: false, coach_autosave: false });
    expect(patch.status).toBe(200);
    expect(patch.body.preferences.coach_id).toBe(4);
    expect(patch.body.preferences.coach_voice).toBe(0);
    expect(patch.body.preferences.coach_autosave).toBe(0);

    await request(app).post('/api/auth/logout').set('Cookie', [`sid=${sid}`]);
    const login = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'coachuser',
      password: 'Password1',
    });
    const sid2 = extractSid(login);
    const me = await request(app).get('/api/users/me').set('Cookie', [`sid=${sid2}`]);
    expect(me.status).toBe(200);
    expect(me.body.preferences.coach_id).toBe(4);
    expect(me.body.preferences.coach_voice).toBe(0);
    expect(me.body.preferences.coach_autosave).toBe(0);
  });

  it('views and updates own profile details (012_profile_details), updates display_name from first/last name, and validates bio/otb_rating', async () => {
    const unauth = await request(app).get('/api/users/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      username: 'profdetails',
      email: 'profdetails@example.com',
      password: 'Password1',
    });
    const sid = extractSid(reg);

    const badBio = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid}`])
      .send({ bio: 'a'.repeat(51) });
    expect(badBio.status).toBe(400);

    const badOtb = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid}`])
      .send({ otb_rating: 3501 });
    expect(badOtb.status).toBe(400);

    const patch = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid}`])
      .send({
        first_name: 'Ada',
        last_name: 'Lovelace',
        location: 'London',
        language: 'English',
        content_language: 'English',
        timezone: 'Europe/London',
        otb_type: 'FIDE',
        otb_rating: 2150,
        bio: 'Analytical engine',
      });
    expect(patch.status).toBe(200);
    expect(patch.body.user.display_name).toBe('Ada Lovelace');
    expect(patch.body.user.first_name).toBe('Ada');
    expect(patch.body.user.last_name).toBe('Lovelace');
    expect(patch.body.user.otb_rating).toBe(2150);

    const me = await request(app).get('/api/users/me').set('Cookie', [`sid=${sid}`]);
    expect(me.status).toBe(200);
    expect(me.body.user.location).toBe('London');
    expect(me.body.user.timezone).toBe('Europe/London');
    expect(me.body.user.otb_type).toBe('FIDE');
    expect(me.body.user.bio).toBe('Analytical engine');
  });

  it('allows changing own username with registration rules and rejects taken usernames case-insensitively', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'TakenName',
      email: 'taken@example.com',
      password: 'Password1',
    });
    const reg = await request(app).post('/api/auth/register').send({
      username: 'old_name',
      email: 'oldname@example.com',
      password: 'Password1',
    });
    const sid = extractSid(reg);

    const invalid = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid}`])
      .send({ username: 'ab' });
    expect(invalid.status).toBe(400);

    const taken = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid}`])
      .send({ username: 'takenname' });
    expect(taken.status).toBe(409);

    const ok = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid}`])
      .send({ username: 'new_name_1' });
    expect(ok.status).toBe(200);
    expect(ok.body.user.username).toBe('new_name_1');
  });

  it('uploads a real PNG avatar, saves avatar_url, serves it under /api/uploads, and rejects non-images', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'avataruser',
      email: 'avataruser@example.com',
      password: 'Password1',
    });
    const sid = extractSid(reg);

    const bad = await request(app)
      .post('/api/users/me/avatar')
      .set('Cookie', [`sid=${sid}`])
      .attach('avatar', Buffer.from('not-an-image-at-all'), 'fake.png');
    expect(bad.status).toBe(400);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const ok = await request(app)
      .post('/api/users/me/avatar')
      .set('Cookie', [`sid=${sid}`])
      .attach('avatar', pngHeader, 'pic.png');
    expect(ok.status).toBe(200);
    expect(ok.body.avatar_url).toMatch(/^\/api\/uploads\/avatars\/[a-f0-9-]+\.png$/);
    expect(ok.body.user.avatar_url).toBe(ok.body.avatar_url);

    const served = await request(app).get(ok.body.avatar_url);
    expect(served.status).toBe(200);
  });

  it('sanitizes about_me HTML to keep basic formatting and strip scripts/event handlers', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'aboutmeuser',
      email: 'aboutme@example.com',
      password: 'Password1',
    });
    const sid = extractSid(reg);

    const res = await request(app)
      .patch('/api/users/me')
      .set('Cookie', [`sid=${sid}`])
      .send({
        about_me: '<p>Hello <b>world</b><script>alert(1)</script><img src=x onerror=alert(2)></p>',
      });
    expect(res.status).toBe(200);
    expect(res.body.user.about_me).toBe('<p>Hello <b>world</b></p>');
  });
});
