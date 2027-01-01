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
let sentEmails;

function extractSid(res) {
  const setCookie = res.headers['set-cookie'] || [];
  const sidCookie = setCookie.find((c) => c.startsWith('sid='));
  if (!sidCookie) return null;
  return sidCookie.split(';')[0].slice(4);
}

beforeEach(() => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessdb-reset-'));
  db = openConnection(path.join(tempDir, 'test.db'));
  runMigrations(db);
  sentEmails = [];
  const mockEmailService = {
    isSmtpConfigured: true,
    async sendPasswordResetOtp(payload) {
      sentEmails.push(payload);
      return { delivered: true, devFallback: false };
    },
  };
  app = createApp({ db, enableRateLimit: false, emailService: mockEmailService });
});

afterEach(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

describe('Forgot password OTP flow', () => {
  it('completes full email -> OTP verify -> password reset -> login and revokes old sessions', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      username: 'otp_user',
      email: 'otp@example.com',
      password: 'OldPassword1',
    });
    expect(reg.status).toBe(201);
    const oldSid = extractSid(reg);

    // Request OTP (case-insensitive email)
    const reqRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'OTP@EXAMPLE.COM' });
    expect(reqRes.status).toBe(200);
    expect(reqRes.body.ok).toBe(true);
    expect(JSON.stringify(reqRes.body)).not.toMatch(/\b\d{6}\b/);

    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe('otp@example.com');
    const otp = sentEmails[0].otp;
    expect(otp).toMatch(/^\d{6}$/);

    // Stored OTP hash must not equal plaintext OTP
    const otpRow = db.prepare('SELECT otp_hash FROM password_reset_otps LIMIT 1').get();
    expect(otpRow.otp_hash).not.toBe(otp);
    expect(otpRow.otp_hash).toMatch(/^[a-f0-9]{64}$/);

    // Verify OTP
    const verifyRes = await request(app)
      .post('/api/auth/verify-reset-otp')
      .send({ email: 'otp@example.com', otp });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.ok).toBe(true);
    const resetToken = verifyRes.body.resetToken;
    expect(resetToken).toBeTruthy();

    // Stored reset token hash must not equal plaintext resetToken
    const verifiedRow = db.prepare('SELECT reset_token_hash FROM password_reset_otps LIMIT 1').get();
    expect(verifiedRow.reset_token_hash).not.toBe(resetToken);
    expect(verifiedRow.reset_token_hash).toMatch(/^[a-f0-9]{64}$/);

    // Reset password
    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: 'otp@example.com',
        resetToken,
        newPassword: 'NewPassword2',
      });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.ok).toBe(true);

    // Old session revoked
    const meRes = await request(app)
      .get('/api/users/me')
      .set('Cookie', [`sid=${oldSid}`]);
    expect(meRes.status).toBe(401);

    // Old password rejected, new password accepted
    const oldLogin = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'otp_user',
      password: 'OldPassword1',
    });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app).post('/api/auth/login').send({
      usernameOrEmail: 'otp_user',
      password: 'NewPassword2',
    });
    expect(newLogin.status).toBe(200);

    // Reset token cannot be reused
    const reuseRes = await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: 'otp@example.com',
        resetToken,
        newPassword: 'AnotherPassword3',
      });
    expect(reuseRes.status).toBe(400);
    expect(reuseRes.body.error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('returns identical generic 200 without sending email for unknown or inactive accounts', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'banned_otp',
      email: 'banned@example.com',
      password: 'Password1',
    });
    db.prepare(`UPDATE users SET account_status = 'banned' WHERE username = 'banned_otp'`).run();

    const unknownRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody@example.com' });
    const bannedRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'banned@example.com' });

    expect(unknownRes.status).toBe(200);
    expect(bannedRes.status).toBe(200);
    expect(unknownRes.body).toEqual(bannedRes.body);
    expect(sentEmails).toHaveLength(0);
  });

  it('invalidates previous OTP when resending and locks OTP after 5 wrong guesses', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'lock_user',
      email: 'lock@example.com',
      password: 'Password1',
    });

    await request(app).post('/api/auth/forgot-password').send({ email: 'lock@example.com' });
    const firstOtp = sentEmails[0].otp;

    await request(app).post('/api/auth/forgot-password').send({ email: 'lock@example.com' });
    const secondOtp = sentEmails[1].otp;

    let attemptsUsed = 0;
    if (firstOtp !== secondOtp) {
      const staleVerify = await request(app)
        .post('/api/auth/verify-reset-otp')
        .send({ email: 'lock@example.com', otp: firstOtp });
      expect(staleVerify.status).toBe(400);
      expect(staleVerify.body.error.code).toBe('INVALID_OTP');
      attemptsUsed = 1;
    }

    const wrongOtp = secondOtp === '000000' ? '111111' : '000000';
    for (let i = attemptsUsed; i < 4; i += 1) {
      const bad = await request(app)
        .post('/api/auth/verify-reset-otp')
        .send({ email: 'lock@example.com', otp: wrongOtp });
      expect(bad.status).toBe(400);
      expect(bad.body.error.code).toBe('INVALID_OTP');
    }

    const locked = await request(app)
      .post('/api/auth/verify-reset-otp')
      .send({ email: 'lock@example.com', otp: wrongOtp });
    expect(locked.status).toBe(400);
    expect(locked.body.error.code).toBe('OTP_LOCKED');

    // Even the real OTP now fails because the row is marked used
    const afterLock = await request(app)
      .post('/api/auth/verify-reset-otp')
      .send({ email: 'lock@example.com', otp: secondOtp });
    expect(afterLock.status).toBe(400);
  });

  it('rejects expired OTP codes and cross-account reset tokens', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'user_a',
      email: 'a@example.com',
      password: 'Password1',
    });
    await request(app).post('/api/auth/register').send({
      username: 'user_b',
      email: 'b@example.com',
      password: 'Password1',
    });

    await request(app).post('/api/auth/forgot-password').send({ email: 'a@example.com' });
    const otpA = sentEmails[0].otp;

    // Expire the OTP manually
    db.prepare(`UPDATE password_reset_otps SET expires_at = datetime('now', '-1 minute')`).run();
    const expiredRes = await request(app)
      .post('/api/auth/verify-reset-otp')
      .send({ email: 'a@example.com', otp: otpA });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.error.code).toBe('INVALID_OTP');

    // Fresh OTP for user A, try resetting user B with A's resetToken
    await request(app).post('/api/auth/forgot-password').send({ email: 'a@example.com' });
    const freshOtpA = sentEmails[1].otp;
    const verifyA = await request(app)
      .post('/api/auth/verify-reset-otp')
      .send({ email: 'a@example.com', otp: freshOtpA });
    expect(verifyA.status).toBe(200);

    const crossReset = await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: 'b@example.com',
        resetToken: verifyA.body.resetToken,
        newPassword: 'HackedPassword1',
      });
    expect(crossReset.status).toBe(400);
    expect(crossReset.body.error.code).toBe('INVALID_RESET_TOKEN');
  });

  it('enforces password validation rules on reset-password', async () => {
    await request(app).post('/api/auth/register').send({
      username: 'pw_rule_user',
      email: 'pw@example.com',
      password: 'Password1',
    });
    await request(app).post('/api/auth/forgot-password').send({ email: 'pw@example.com' });
    const verify = await request(app)
      .post('/api/auth/verify-reset-otp')
      .send({ email: 'pw@example.com', otp: sentEmails[0].otp });

    const weak = await request(app)
      .post('/api/auth/reset-password')
      .send({
        email: 'pw@example.com',
        resetToken: verify.body.resetToken,
        newPassword: 'short',
      });
    expect(weak.status).toBe(400);
  });
});
