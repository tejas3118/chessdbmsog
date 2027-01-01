import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import {
  generateOtp,
  generateSessionToken,
  hashOtp,
  hashSessionToken,
  safeHexEqual,
} from '../utils/crypto.js';
import { AppError } from '../utils/errors.js';

const SKILL_RATINGS = {
  beginner: 800,
  intermediate: 1200,
  advanced: 1600,
};

const GENERIC_RESET_MESSAGE =
  'If an account with that email exists, a 6-digit verification code has been sent.';

export function createAuthService({ db, userRepo, sessionRepo, passwordResetRepo, emailService }) {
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

    async requestPasswordReset({ email }) {
      const normalizedEmail = email.trim();
      const authUser = userRepo.findAuthByEmail(normalizedEmail);
      if (!authUser || authUser.account_status !== 'active') {
        return { ok: true, message: GENERIC_RESET_MESSAGE };
      }

      const otp = generateOtp();
      const otpHash = hashOtp(authUser.id, otp);
      const ttlMinutes = env.OTP_TTL_MINUTES;

      const storeOtp = db.transaction(() => {
        passwordResetRepo.invalidateActiveForUser(authUser.id);
        passwordResetRepo.createOtp({
          userId: authUser.id,
          otpHash,
          ttlMinutes,
          maxAttempts: 5,
        });
      });
      storeOtp();

      try {
        await emailService.sendPasswordResetOtp({
          to: authUser.email,
          username: authUser.username,
          otp,
          expiresMinutes: ttlMinutes,
        });
      } catch (err) {
        const hint =
          err?.code === 'EAUTH'
            ? ' SMTP authentication failed (for Gmail, use a 16-character App Password).'
            : '';
        console.error(`Failed to send password reset email (${err?.code || 'ERROR'}).${hint}`);
        throw new AppError(
          503,
          'EMAIL_DELIVERY_FAILED',
          'Could not send verification email right now. Please try again later.'
        );
      }

      return { ok: true, message: GENERIC_RESET_MESSAGE };
    },

    verifyPasswordResetOtp({ email, otp }) {
      const normalizedEmail = email.trim();
      const authUser = userRepo.findAuthByEmail(normalizedEmail);
      if (!authUser || authUser.account_status !== 'active') {
        throw new AppError(400, 'INVALID_OTP', 'Invalid or expired verification code.');
      }

      const record = passwordResetRepo.findLatestActiveByUser(authUser.id);
      if (!record) {
        throw new AppError(400, 'INVALID_OTP', 'Invalid or expired verification code.');
      }

      if (record.attempts >= record.max_attempts) {
        passwordResetRepo.markUsed(record.id);
        throw new AppError(
          400,
          'OTP_LOCKED',
          'Too many failed attempts. Please request a new verification code.'
        );
      }

      const candidateHash = hashOtp(authUser.id, otp.trim());
      if (!safeHexEqual(candidateHash, record.otp_hash)) {
        const updated = passwordResetRepo.incrementAttempts(record.id);
        if (updated && updated.attempts >= updated.max_attempts) {
          passwordResetRepo.markUsed(record.id);
          throw new AppError(
            400,
            'OTP_LOCKED',
            'Too many failed attempts. Please request a new verification code.'
          );
        }
        throw new AppError(400, 'INVALID_OTP', 'Invalid or expired verification code.');
      }

      const resetToken = generateSessionToken();
      const resetTokenHash = hashSessionToken(resetToken);
      const updated = passwordResetRepo.markVerifiedWithResetToken({
        id: record.id,
        resetTokenHash,
        ttlMinutes: env.OTP_TTL_MINUTES,
      });

      if (!updated) {
        throw new AppError(400, 'INVALID_OTP', 'Invalid or expired verification code.');
      }

      return { ok: true, resetToken };
    },

    async resetPassword({ email, resetToken, newPassword }) {
      const normalizedEmail = email.trim();
      const authUser = userRepo.findAuthByEmail(normalizedEmail);
      if (!authUser || authUser.account_status !== 'active') {
        throw new AppError(
          400,
          'INVALID_RESET_TOKEN',
          'Invalid or expired reset session. Please request a new code.'
        );
      }

      const resetTokenHash = hashSessionToken(resetToken.trim());
      const record = passwordResetRepo.findActiveByResetTokenHash(resetTokenHash);
      if (!record || record.user_id !== authUser.id) {
        throw new AppError(
          400,
          'INVALID_RESET_TOKEN',
          'Invalid or expired reset session. Please request a new code.'
        );
      }

      const passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);

      const commitReset = db.transaction(() => {
        passwordResetRepo.markUsed(record.id);
        userRepo.updatePasswordHash(authUser.id, passwordHash);
        sessionRepo.revokeAllForUser(authUser.id);
      });
      commitReset();

      return {
        ok: true,
        message: 'Password updated successfully. You can now log in with your new password.',
      };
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
