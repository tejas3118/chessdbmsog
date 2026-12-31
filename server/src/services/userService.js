import bcrypt from 'bcryptjs';
import sanitizeHtml from 'sanitize-html';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

export function createUserService({ db, userRepo, sessionRepo, clubRepo = null }) {
  return {
    listCoaches() {
      return userRepo.listCoaches();
    },

    listCoachLines(coachId) {
      return userRepo.listCoachLines(coachId);
    },

    getMe(userId) {
      const user = userRepo.findById(userId);
      if (!user) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }
      const ratings = userRepo.getRatings(userId);
      const preferences = userRepo.getPreferences(userId);
      return { user, ratings, preferences };
    },

    updateProfile(userId, fields) {
      if (fields.username !== undefined && userRepo.isUsernameTaken(fields.username, userId)) {
        throw new AppError(409, 'USERNAME_TAKEN', 'Username is already taken.');
      }
      const nextFields = { ...fields };
      if (typeof nextFields.about_me === 'string') {
        nextFields.about_me = sanitizeHtml(nextFields.about_me, {
          allowedTags: ['b', 'i', 'em', 'strong', 'u', 'p', 'br', 'ul', 'ol', 'li', 'a'],
          allowedAttributes: { a: ['href', 'target', 'rel'] },
          allowedSchemes: ['http', 'https', 'mailto'],
        });
      }
      const user = userRepo.updateProfile(userId, nextFields);
      return { user };
    },

    updatePreferences(userId, fields) {
      const preferences = userRepo.updatePreferences(userId, fields);
      return { preferences };
    },

    async changePassword(userId, currentSessionId, { currentPassword, newPassword }) {
      const authUser = userRepo.findAuthById(userId);
      if (!authUser) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const valid = await bcrypt.compare(currentPassword, authUser.password_hash);
      if (!valid) {
        throw new AppError(401, 'INVALID_PASSWORD', 'Current password is incorrect.');
      }

      const newHash = await bcrypt.hash(newPassword, env.BCRYPT_ROUNDS);
      const tx = db.transaction(() => {
        userRepo.updatePasswordHash(userId, newHash);
        sessionRepo.revokeOtherForUser(userId, currentSessionId);
      });
      tx();
    },

    async changeEmail(userId, { newEmail, password }) {
      const authUser = userRepo.findAuthById(userId);
      if (!authUser) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const valid = await bcrypt.compare(password, authUser.password_hash);
      if (!valid) {
        throw new AppError(401, 'INVALID_PASSWORD', 'Password is incorrect.');
      }

      if (
        authUser.email.toLowerCase() !== newEmail.toLowerCase() &&
        userRepo.existsByEmail(newEmail)
      ) {
        throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered.');
      }

      const user = userRepo.updateEmail(userId, newEmail);
      return { user };
    },

    async closeAccount(userId, { password }) {
      const authUser = userRepo.findAuthById(userId);
      if (!authUser) {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      const valid = await bcrypt.compare(password, authUser.password_hash);
      if (!valid) {
        throw new AppError(401, 'INVALID_PASSWORD', 'Password is incorrect.');
      }

      const tx = db.transaction(() => {
        userRepo.softCloseAccount(userId);
        sessionRepo.revokeAllForUser(userId);
      });
      tx();
    },

    getPublicProfile(username, viewerUserId = null) {
      const user = userRepo.findByUsername(username);
      if (!user || user.account_status === 'closed') {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }

      if (viewerUserId !== user.id) {
        userRepo.incrementProfileViews(user.id);
        user.profile_views += 1;
      }

      const ratings = userRepo.getRatings(user.id);
      const stats = userRepo.getStats(user.id);
      const clubs = clubRepo ? clubRepo.listClubsForUser(user.id) : [];
      return { user, ratings, stats, clubs };
    },

    getRatingHistory(username, category = null) {
      const user = userRepo.findByUsername(username);
      if (!user || user.account_status === 'closed') {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }
      const history = userRepo.getRatingHistory(user.id, category);
      return { history };
    },

    getDetailedStats(username) {
      const user = userRepo.findByUsername(username);
      if (!user || user.account_status === 'closed') {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }
      return userRepo.getDetailedStats(user.id);
    },
  };
}
