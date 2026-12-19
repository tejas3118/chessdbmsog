import crypto from 'node:crypto';
import { env } from '../config/env.js';

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token, secret = env.SESSION_SECRET) {
  return crypto.createHmac('sha256', secret).update(token).digest('hex');
}
