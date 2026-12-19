import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { generateSessionToken, hashSessionToken } from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const SKILL_RATINGS = {
  beginner: 800,
  intermediate: 1200,
  advanced: 1600,
};

export function createAuthService({ db, userRepo, sessionRepo }) {
  function issueSession(userId, deviceInfo) {
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    sessionRepo.createSession({
      userId,
      tokenHash,
      deviceInfo,
      ttlDays: env.SESSION_TTL_DAYS,
    });
    return token;
  }

  return {
    async register({ username, email, password, display_name, skill_level, deviceInfo }) {
      if (userRepo.existsByUsername(username)) {
        throw new AppError(409, 'USERNAME_TAKEN', 'Username is already taken.');
      }
      if (userRepo.existsByEmail(email)) {
        throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered.');
      }

      const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
      const startingRating = SKILL_RATINGS[skill_level ?? 'intermediate'];
      const displayName = display_name?.trim() || username;

      const user = userRepo.createUserWithStartingRating({
        username,
        email,
        passwordHash,
        displayName,
        startingRating,
      });

      const token = issueSession(user.id, deviceInfo);
      return { user, token };
    },

    async login({ usernameOrEmail, password, deviceInfo }) {
      const authUser = userRepo.findAuthByUsernameOrEmail(usernameOrEmail);
      if (!authUser) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username/email or password.');
      }

      const ok = await bcrypt.compare(password, authUser.password_hash);
      if (!ok) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid username/email or password.');
      }

      if (authUser.account_status !== 'active') {
        throw new AppError(403, 'ACCOUNT_INACTIVE', 'This account is closed or banned.');
      }

      const token = issueSession(authUser.id, deviceInfo);
      const user = userRepo.findById(authUser.id);
      userRepo.touchLastOnlineIfStale(authUser.id);
      return { user, token };
    },

    logout(sessionId) {
      sessionRepo.revokeById(sessionId);
    },

    logoutAll(userId) {
      sessionRepo.revokeAllForUser(userId);
    },

    authenticateToken(token) {
      if (!token) return null;
      const tokenHash = hashSessionToken(token);
      const record = sessionRepo.findActiveSessionWithUser(tokenHash);
      if (!record) return null;
      if (record.account_status !== 'active') return null;

      userRepo.touchLastOnlineIfStale(record.user_id);
      const { session_id, user_id, expires_at, revoked_at, ...user } = record;
      return {
        sessionId: session_id,
        user: { id: user_id, ...user },
      };
    },
  };
}
