import { Router } from 'express';

export function createGameRoutes({ gameService, authMiddleware }) {
  const router = Router();

  router.get('/:id', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const game = gameService.getGame(req.params.id, req.user?.id ?? null);
      res.json({ game });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
