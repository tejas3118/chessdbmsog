import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const markReadSchema = z.object({
  ids: z.array(z.number().int().positive()).optional(),
});

export function createNotificationRoutes({ notificationService, authMiddleware }) {
  const router = Router();

  router.get('/', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const data = notificationService.list(req.user.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/read',
    authMiddleware.requireAuth,
    validateBody(markReadSchema),
    (req, res, next) => {
      try {
        const data = notificationService.markRead(
          req.user.id,
          req.validatedBody.ids ?? null
        );
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
