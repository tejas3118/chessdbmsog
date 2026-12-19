import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const createChallengeSchema = z.object({
  time_control_id: z.number().int().positive().optional(),
  base: z.number().int().min(10).max(10800).optional(),
  increment: z.number().int().min(0).max(180).optional(),
  is_rated: z.boolean().optional(),
  color_preference: z.enum(['white', 'black', 'random']).optional(),
  rating_min: z.number().int().min(100).max(3500).nullable().optional(),
  rating_max: z.number().int().min(100).max(3500).nullable().optional(),
  target_user_id: z.number().int().positive().nullable().optional(),
  link: z.boolean().optional(),
});

export function createChallengeRoutes({ challengeService, authMiddleware }) {
  const router = Router();

  router.post(
    '/',
    authMiddleware.requireAuth,
    validateBody(createChallengeSchema),
    (req, res, next) => {
      try {
        const challenge = challengeService.createChallenge({
          creatorId: req.user.id,
          ...req.validatedBody,
        });
        res.status(201).json({ challenge });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/time-controls', (_req, res, next) => {
    try {
      const timeControls = challengeService.listTimeControls();
      res.json({ timeControls });
    } catch (err) {
      next(err);
    }
  });

  router.get('/open', (_req, res, next) => {
    try {
      const challenges = challengeService.listOpen();
      res.json({ challenges });
    } catch (err) {
      next(err);
    }
  });

  router.get('/link/:token', (req, res, next) => {
    try {
      const challenge = challengeService.getByToken(req.params.token);
      res.json({ challenge });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/accept', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const game = challengeService.acceptChallenge({
        challengeId: req.params.id,
        acceptorId: req.user.id,
      });
      res.json({ game });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/cancel', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const result = challengeService.cancelChallenge({
        challengeId: req.params.id,
        userId: req.user.id,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
