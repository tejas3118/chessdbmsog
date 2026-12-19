import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const requestFriendSchema = z.object({
  username: z.string().trim().min(1),
});

export function createFriendRoutes({ socialService, authMiddleware }) {
  const router = Router();

  router.get('/', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const friends = socialService.listFriends(req.user.id);
      res.json({ friends });
    } catch (err) {
      next(err);
    }
  });

  router.get('/requests', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const requests = socialService.listRequests(req.user.id);
      res.json(requests);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/request',
    authMiddleware.requireAuth,
    validateBody(requestFriendSchema),
    (req, res, next) => {
      try {
        const result = socialService.requestFriend(
          req.user.id,
          req.validatedBody.username
        );
        res.status(result.autoAccepted ? 200 : 201).json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/:id/accept', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const result = socialService.acceptRequest(req.params.id, req.user.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/decline', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const result = socialService.declineRequest(req.params.id, req.user.id);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.delete('/:userId', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const result = socialService.removeFriend(req.user.id, req.params.userId);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
