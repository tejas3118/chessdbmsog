import { Router } from 'express';

export function createGameRoutes({ gameService, authMiddleware }) {
  const router = Router();

  router.get('/archive', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const username = req.query.username || req.user?.username;
      if (!username) {
        return res.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'username query parameter is required.' },
        });
      }
      const data = gameService.getArchive({
        username: String(username),
        time_class: req.query.time_class ? String(req.query.time_class) : null,
        result: req.query.result ? String(req.query.result) : null,
        opponent: req.query.opponent ? String(req.query.opponent) : null,
        cursor: req.query.cursor ? String(req.query.cursor) : null,
        limit: req.query.limit ? Number(req.query.limit) : 20,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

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
