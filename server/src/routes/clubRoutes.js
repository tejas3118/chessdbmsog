import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const createClubSchema = z.object({
  name: z.string().trim().min(3).max(60),
  description: z.string().trim().min(1).max(1000),
  country_code: z.string().trim().length(2).nullable().optional(),
});

const updateClubSchema = z.object({
  description: z.string().trim().min(1).max(1000),
});

const memberActionSchema = z.object({
  action: z.enum(['promote', 'demote', 'remove']),
});

const createPostSchema = z.object({
  body: z.string().trim().min(1).max(2000),
});

const createMessageSchema = z.object({
  body: z.string().trim().min(1).max(500),
});

export function createClubRoutes({ clubService, authMiddleware, clubMiddleware }) {
  const router = Router();
  const { loadClub, requireClubRole } = clubMiddleware;

  router.get('/', (req, res, next) => {
    try {
      const data = clubService.listClubs({
        q: req.query.q ? String(req.query.q) : '',
        sort: req.query.sort === 'new' ? 'new' : 'members',
        cursor: req.query.cursor ? String(req.query.cursor) : null,
        limit: req.query.limit ? Number(req.query.limit) : 20,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    authMiddleware.requireAuth,
    validateBody(createClubSchema),
    (req, res, next) => {
      try {
        const data = clubService.createClub({
          ...req.validatedBody,
          ownerId: req.user.id,
        });
        res.status(201).json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:slug', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const data = clubService.getClubDetail(req.params.slug, req.user?.id ?? null);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:slug/join',
    authMiddleware.requireAuth,
    loadClub,
    (req, res, next) => {
      try {
        const data = clubService.joinClub(req.club, req.user.id);
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:slug/messages',
    authMiddleware.requireAuth,
    loadClub,
    (req, res, next) => {
      try {
        const limit = req.query.limit ? Number(req.query.limit) : 50;
        const data = clubService.listMessages(req.club, req.user.id, limit);
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:slug/messages',
    authMiddleware.requireAuth,
    loadClub,
    validateBody(createMessageSchema),
    (req, res, next) => {
      try {
        const data = clubService.createMessage(req.club, req.user.id, req.validatedBody.body);
        res.status(201).json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:slug/leave',
    authMiddleware.requireAuth,
    loadClub,
    (req, res, next) => {
      try {
        const data = clubService.leaveClub(req.club, req.user.id, req.clubRole);
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:slug',
    authMiddleware.requireAuth,
    loadClub,
    requireClubRole('owner', 'admin'),
    validateBody(updateClubSchema),
    (req, res, next) => {
      try {
        const data = clubService.updateDescription(
          req.club,
          req.validatedBody.description
        );
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/:slug/members/:userId',
    authMiddleware.requireAuth,
    loadClub,
    requireClubRole('owner', 'admin'),
    validateBody(memberActionSchema),
    (req, res, next) => {
      try {
        const data = clubService.manageMember({
          club: req.club,
          actorRole: req.clubRole,
          targetUserId: req.params.userId,
          action: req.validatedBody.action,
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.get(
    '/:slug/posts',
    authMiddleware.optionalAuth,
    loadClub,
    requireClubRole('owner', 'admin', 'member'),
    (req, res, next) => {
      try {
        const data = clubService.listPosts(req.club.id, {
          cursor: req.query.cursor ? String(req.query.cursor) : null,
          limit: req.query.limit ? Number(req.query.limit) : 20,
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:slug/posts',
    authMiddleware.optionalAuth,
    loadClub,
    requireClubRole('owner', 'admin', 'member'),
    validateBody(createPostSchema),
    (req, res, next) => {
      try {
        const data = clubService.createPost(
          req.club.id,
          req.user.id,
          req.validatedBody.body
        );
        res.status(201).json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/:slug/posts/:postId',
    authMiddleware.optionalAuth,
    loadClub,
    requireClubRole('owner', 'admin', 'member'),
    (req, res, next) => {
      try {
        const data = clubService.deletePost({
          clubId: req.club.id,
          postId: req.params.postId,
          actorUserId: req.user.id,
          actorRole: req.clubRole,
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
