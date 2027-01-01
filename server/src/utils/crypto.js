import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token, secret = env.SESSION_SECRET) {
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}

export function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashOtp(userId, otp, secret = env.SESSION_SECRET) {
  return crypto.createHmac('sha256', secret).update(`otp:${userId}:${otp}`).digest('hex');
}

export function safeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}
