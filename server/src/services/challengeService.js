import crypto from 'node:crypto';
import { AppError } from '../utils/errors.js';

export function createChallengeService({
  challengeRepo,
  gameService,
  friendshipRepo = null,
  userRepo = null,
  notificationService = null,
}) {
  return {
    createChallenge({
      creatorId,
      time_control_id,
      base,
      increment,
      is_rated = true,
      color_preference = 'random',
      rating_min = null,
      rating_max = null,
      target_user_id = null,
      link = false,
    }) {
      gameService.assertNotInActiveGame(creatorId);
      if (target_user_id) {
        if (target_user_id === creatorId) {
          throw new AppError(400, 'SELF_CHALLENGE', 'Cannot challenge yourself.');
        }
        if (friendshipRepo && !friendshipRepo.areFriends(creatorId, target_user_id)) {
          throw new AppError(403, 'NOT_FRIENDS', 'You can only challenge accepted friends directly.');
        }
      }

      const tc = gameService.resolveTimeControl({ time_control_id, base, increment });
      const linkToken = link ? crypto.randomBytes(12).toString('base64url') : null;

      const challenge = challengeRepo.createChallenge({
        creatorId,
        targetUserId: target_user_id,
        timeControlId: tc.id,
        isRated: is_rated,
        colorPreference: is_rated ? 'random' : color_preference,
        ratingMin: rating_min,
        ratingMax: rating_max,
        linkToken,
      });

      if (target_user_id && notificationService) {
        const creator = userRepo?.findById(creatorId);
        const payload = {
          challengeId: challenge.id,
          fromUserId: creatorId,
          fromUsername: creator?.username || challenge.creator_username,
          timeControlLabel: challenge.time_control_label,
          isRated: Boolean(challenge.is_rated),
        };
        notificationService.notify({
          userId: target_user_id,
          type: 'challenge_received',
          payload,
        });
        notificationService.emitToUser(target_user_id, 'challenge:received', payload);
      } else if (!target_user_id && !linkToken && notificationService?.emitToAll) {
        notificationService.emitToAll('challenge:open_created', { challenge });
      }

      return challenge;
    },

    listTimeControls() {
      return challengeRepo.listTimeControls();
    },

    listOpen() {
      return challengeRepo.findOpenPublic();
    },

    getByToken(token) {
      const ch = challengeRepo.findByToken(token);
      if (!ch || ch.status !== 'open') {
        throw new AppError(404, 'CHALLENGE_NOT_FOUND', 'Challenge link not found or expired.');
      }
      return ch;
    },

    acceptChallenge({ challengeId, acceptorId }) {
      const ch = challengeRepo.findById(Number(challengeId));
      if (!ch || ch.status !== 'open') {
        throw new AppError(404, 'CHALLENGE_NOT_FOUND', 'Open challenge not found.');
      }
      if (ch.creator_id === acceptorId) {
        throw new AppError(400, 'SELF_CHALLENGE', 'Cannot accept your own challenge.');
      }
      if (ch.target_user_id && ch.target_user_id !== acceptorId) {
        throw new AppError(403, 'FORBIDDEN', 'This challenge is for another player.');
      }

      gameService.assertNotInActiveGame(acceptorId);
      gameService.assertNotInActiveGame(ch.creator_id);

      let whiteUserId;
      let blackUserId;
      if (ch.color_preference === 'white') {
        whiteUserId = ch.creator_id;
        blackUserId = acceptorId;
      } else if (ch.color_preference === 'black') {
        whiteUserId = acceptorId;
        blackUserId = ch.creator_id;
      } else {
        const creatorIsWhite = Math.random() < 0.5;
        whiteUserId = creatorIsWhite ? ch.creator_id : acceptorId;
        blackUserId = creatorIsWhite ? acceptorId : ch.creator_id;
      }

      const tc = challengeRepo.findTimeControlById(ch.time_control_id);
      const game = gameService.startNewGame({
        whiteUserId,
        blackUserId,
        timeControl: tc,
        isRated: Boolean(ch.is_rated),
      });

      challengeRepo.markAccepted(ch.id, game.gameId);
      notificationService?.emitToAll?.('challenge:open_removed', { challengeId: ch.id });
      return game;
    },

    cancelChallenge({ challengeId, userId }) {
      const ok = challengeRepo.markCancelled(Number(challengeId), userId);
      if (!ok) {
        throw new AppError(404, 'CHALLENGE_NOT_FOUND', 'Open challenge not found.');
      }
      notificationService?.emitToAll?.('challenge:open_removed', {
        challengeId: Number(challengeId),
      });
      return { ok: true };
    },
  };
}
