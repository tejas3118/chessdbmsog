import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const moveSchema = z.object({
  uci: z.string().trim().min(4).max(5),
});

function getSessionKey(req) {
  return req.user ? `u:${req.user.id}` : `ip:${req.ip || 'guest'}`;
}

export function createPuzzleRoutes({ puzzleService, authMiddleware }) {
  const router = Router();

  router.get('/next', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const data = puzzleService.getNext({
        userId: req.user?.id ?? null,
        sessionKey: getSessionKey(req),
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/daily', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const dateStr = req.query.date ? String(req.query.date) : null;
      const data = puzzleService.getDaily({
        dateStr,
        userId: req.user?.id ?? null,
        sessionKey: getSessionKey(req),
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/stats', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const data = puzzleService.getStats(req.user.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const data = puzzleService.getById(req.params.id);
      if (!data) {
        return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Puzzle not found.' } });
      }
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/hint', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const data = puzzleService.requestHint({
        puzzleId: req.params.id,
        sessionKey: getSessionKey(req),
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/:id/move',
    authMiddleware.optionalAuth,
    validateBody(moveSchema),
    (req, res, next) => {
      try {
        const data = puzzleService.submitMove({
          puzzleId: req.params.id,
          uci: req.validatedBody.uci,
          userId: req.user?.id ?? null,
          sessionKey: getSessionKey(req),
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
