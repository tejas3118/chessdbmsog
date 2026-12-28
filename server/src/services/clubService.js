import { AppError } from '../utils/errors.js';

function slugifyName(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'club';
}

export function createClubService({ clubRepo }) {
  let io = null;

  return {
    setIo(ioInstance) {
      io = ioInstance;
    },

    isMember(clubId, userId) {
      return Boolean(clubRepo.getMemberRole(clubId, userId));
    },

    listClubs({ q, sort, cursor, limit }) {
      return clubRepo.list({ q, sort, cursor, limit });
    },

    createClub({ name, description, country_code, ownerId }) {
      const trimmedName = name.trim();
      const slug = slugifyName(trimmedName);

      if (clubRepo.existsByNameOrSlug(trimmedName, slug)) {
        throw new AppError(409, 'CLUB_EXISTS', 'A club with that name already exists.');
      }

      const club = clubRepo.create({
        slug,
        name: trimmedName,
        description: description.trim(),
        countryCode: country_code?.trim().toUpperCase() || null,
        ownerId,
      });

      return this.getClubDetail(club.slug, ownerId);
    },

    getClubDetail(slug, viewerUserId = null) {
      const club = clubRepo.findBySlug(slug);
      if (!club) {
        throw new AppError(404, 'CLUB_NOT_FOUND', 'Club not found.');
      }
      const leaders = clubRepo.listLeaders(club.id);
      const members = clubRepo.listMembers(club.id, 50);
      const myRole = clubRepo.getMemberRole(club.id, viewerUserId);
      return {
        club,
        leaders,
        members,
        isMember: Boolean(myRole),
        myRole,
      };
    },

    joinClub(club, userId) {
      const existing = clubRepo.getMemberRole(club.id, userId);
      if (existing) {
        return { joined: true, role: existing };
      }
      clubRepo.addMember(club.id, userId, 'member');
      return { joined: true, role: 'member' };
    },

    leaveClub(club, userId, myRole) {
      if (!myRole) {
        throw new AppError(400, 'NOT_A_MEMBER', 'You are not a member of this club.');
      }
      if (myRole === 'owner') {
        throw new AppError(400, 'OWNER_CANNOT_LEAVE', 'The club owner cannot leave the club.');
      }
      clubRepo.removeMember(club.id, userId);
      return { left: true };
    },

    updateDescription(club, description) {
      const updated = clubRepo.updateDescription(club.id, description.trim());
      return { club: updated };
    },

    listMessages(club, userId, limit = 50) {
      const role = clubRepo.getMemberRole(club.id, userId);
      if (!role) {
        throw new AppError(403, 'FORBIDDEN', 'Only club members can view club chat.');
      }
      const messages = clubRepo.listMessages(club.id, limit);
      return { messages };
    },

    createMessage(club, userId, body) {
      const role = clubRepo.getMemberRole(club.id, userId);
      if (!role) {
        throw new AppError(403, 'FORBIDDEN', 'Only club members can send club chat messages.');
      }
      const trimmed = String(body || '').trim();
      if (!trimmed || trimmed.length > 500) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Message must be between 1 and 500 characters.');
      }
      const message = clubRepo.createMessage(club.id, userId, trimmed);
      if (io) {
        io.to(`club:${club.id}`).emit('club:message', { clubId: club.id, message });
      }
      return { message };
    },

    manageMember({ club, actorRole, targetUserId, action }) {
      const targetId = Number(targetUserId);
      const targetRole = clubRepo.getMemberRole(club.id, targetId);
      if (!targetRole) {
        throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found in this club.');
      }
      if (targetRole === 'owner') {
        throw new AppError(403, 'CANNOT_MODIFY_OWNER', 'Cannot modify the club owner.');
      }
      if (actorRole === 'admin' && targetRole === 'admin' && (action === 'demote' || action === 'remove')) {
        throw new AppError(403, 'ADMIN_CANNOT_DEMOTE_ADMIN', 'Admins cannot demote or remove another admin.');
      }

      if (action === 'promote') {
        clubRepo.updateMemberRole(club.id, targetId, 'admin');
        return { userId: targetId, role: 'admin' };
      }
      if (action === 'demote') {
        clubRepo.updateMemberRole(club.id, targetId, 'member');
        return { userId: targetId, role: 'member' };
      }
      if (action === 'remove') {
        clubRepo.removeMember(club.id, targetId);
        return { removed: true, userId: targetId };
      }
      throw new AppError(400, 'INVALID_ACTION', 'Invalid member action.');
    },

    listPosts(clubId, { cursor, limit }) {
      return clubRepo.listPosts(clubId, { cursor, limit });
    },

    createPost(clubId, authorId, body) {
      const post = clubRepo.createPost({
        clubId,
        authorId,
        body: body.trim(),
      });
      return { post };
    },

    deletePost({ clubId, postId, actorUserId, actorRole }) {
      const post = clubRepo.findPostById(Number(postId), clubId);
      if (!post) {
        throw new AppError(404, 'POST_NOT_FOUND', 'Post not found.');
      }
      const isMod = actorRole === 'owner' || actorRole === 'admin';
      if (post.author_id !== actorUserId && !isMod) {
        throw new AppError(403, 'FORBIDDEN', 'You can only delete your own posts.');
      }
      clubRepo.deletePost(post.id, clubId);
      return { ok: true };
    },
  };
}
