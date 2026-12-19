import { AppError } from '../utils/errors.js';

export function createSocialService({
  db,
  userRepo,
  friendshipRepo,
  messageRepo,
  notificationService,
  gameService,
}) {
  return {
    searchUsers(query) {
      const q = (query || '').trim();
      if (!q) return [];
      return userRepo.searchByUsernamePrefix(q, 10);
    },

    listFriends(userId) {
      const friends = friendshipRepo.listAcceptedFriends(userId);
      return friends.map((f) => ({
        ...f,
        online: gameService.isUserOnline(f.id),
      }));
    },

    listRequests(userId) {
      return friendshipRepo.listRequests(userId);
    },

    requestFriend(requesterId, targetUsername) {
      const requester = userRepo.findById(requesterId);
      const target = userRepo.findByUsername(targetUsername);
      if (!target || target.account_status !== 'active') {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }
      if (target.id === requesterId) {
        throw new AppError(400, 'SELF_FRIEND_REQUEST', 'You cannot send a friend request to yourself.');
      }

      const existing = friendshipRepo.findPair(requesterId, target.id);
      if (existing) {
        if (existing.status === 'accepted') {
          throw new AppError(409, 'ALREADY_FRIENDS', 'You are already friends.');
        }
        if (existing.status === 'pending') {
          if (existing.requester_id === requesterId) {
            throw new AppError(409, 'REQUEST_ALREADY_SENT', 'Friend request already sent.');
          }
          // B already requested A -> auto-accept!
          const accepted = friendshipRepo.acceptById(existing.id, requesterId);
          notificationService.notify({
            userId: target.id,
            type: 'friend_accepted',
            payload: { userId: requester.id, username: requester.username },
          });
          notificationService.notify({
            userId: requester.id,
            type: 'friend_accepted',
            payload: { userId: target.id, username: target.username },
          });
          return { friendship: accepted, autoAccepted: true };
        }
        if (existing.status === 'declined') {
          const recent = db
            .prepare(
              `SELECT 1 FROM friendships
               WHERE id = ? AND created_at > datetime('now', '-1 day')`
            )
            .get(existing.id);
          if (recent) {
            throw new AppError(
              429,
              'COOLDOWN_ACTIVE',
              'You can re-request a declined friend request once every 24 hours.'
            );
          }
          const reopened = friendshipRepo.reopenDeclined(existing.id, requesterId, target.id);
          notificationService.notify({
            userId: target.id,
            type: 'friend_request',
            payload: {
              friendshipId: reopened.id,
              fromUserId: requester.id,
              fromUsername: requester.username,
            },
          });
          return { friendship: reopened, autoAccepted: false };
        }
      }

      const created = friendshipRepo.createRequest(requesterId, target.id);
      notificationService.notify({
        userId: target.id,
        type: 'friend_request',
        payload: {
          friendshipId: created.id,
          fromUserId: requester.id,
          fromUsername: requester.username,
        },
      });
      return { friendship: created, autoAccepted: false };
    },

    acceptRequest(friendshipId, userId) {
      const accepted = friendshipRepo.acceptById(Number(friendshipId), userId);
      if (!accepted) {
        throw new AppError(404, 'REQUEST_NOT_FOUND', 'Pending friend request not found.');
      }
      const accepter = userRepo.findById(userId);
      notificationService.notify({
        userId: accepted.requester_id,
        type: 'friend_accepted',
        payload: { userId: accepter.id, username: accepter.username },
      });
      return { friendship: accepted };
    },

    declineRequest(friendshipId, userId) {
      const ok = friendshipRepo.declineById(Number(friendshipId), userId);
      if (!ok) {
        throw new AppError(404, 'REQUEST_NOT_FOUND', 'Pending friend request not found.');
      }
      return { ok: true };
    },

    removeFriend(userId, friendUserId) {
      const ok = friendshipRepo.deleteFriendship(userId, Number(friendUserId));
      if (!ok) {
        throw new AppError(404, 'FRIENDSHIP_NOT_FOUND', 'Friendship not found.');
      }
      return { ok: true };
    },

    getMessages(userId, otherUsername, beforeId = null) {
      const other = userRepo.findByUsername(otherUsername);
      if (!other || other.account_status !== 'active') {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }
      if (!friendshipRepo.areFriends(userId, other.id)) {
        throw new AppError(403, 'NOT_FRIENDS', 'You can only message accepted friends.');
      }
      messageRepo.markConversationRead({ userId, senderId: other.id });
      const messages = messageRepo.listConversation({
        userId,
        otherUserId: other.id,
        beforeId,
      });
      return { messages, peer: { id: other.id, username: other.username, display_name: other.display_name } };
    },

    sendMessage(userId, recipientUsername, body) {
      const sender = userRepo.findById(userId);
      const recipient = userRepo.findByUsername(recipientUsername);
      if (!recipient || recipient.account_status !== 'active') {
        throw new AppError(404, 'USER_NOT_FOUND', 'Recipient not found.');
      }
      if (!friendshipRepo.areFriends(userId, recipient.id)) {
        throw new AppError(403, 'NOT_FRIENDS', 'You can only message accepted friends.');
      }

      const message = messageRepo.create({
        senderId: userId,
        recipientId: recipient.id,
        body,
      });

      notificationService.notify({
        userId: recipient.id,
        type: 'message_received',
        payload: { fromUserId: sender.id, fromUsername: sender.username },
      });
      notificationService.emitToUser(recipient.id, 'message:new', { message });

      return { message };
    },
  };
}
