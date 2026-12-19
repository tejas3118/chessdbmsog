import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const sendMessageSchema = z.object({
  recipient: z.string().trim().min(1),
  body: z.string().trim().min(1).max(1000),
});

export function createMessageRoutes({ socialService, authMiddleware, messageLimiter }) {
  const router = Router();
  const limitMiddleware = messageLimiter ? [messageLimiter] : [];

  router.get('/:username', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const beforeId = req.query.beforeId ? Number(req.query.beforeId) : null;
      const data = socialService.getMessages(
        req.user.id,
        req.params.username,
        beforeId
      );
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    authMiddleware.requireAuth,
    ...limitMiddleware,
    validateBody(sendMessageSchema),
    (req, res, next) => {
      try {
        const data = socialService.sendMessage(
          req.user.id,
          req.validatedBody.recipient,
          req.validatedBody.body
        );
        res.status(201).json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
