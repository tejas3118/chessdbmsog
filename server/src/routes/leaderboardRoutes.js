import { Router } from 'express';
import { AppError } from '../utils/errors.js';

const VALID_CATEGORIES = new Set(['bullet', 'blitz', 'rapid', 'puzzle']);
const VALID_SCOPES = new Set(['global', 'country', 'friends']);

export function createLeaderboardRoutes({ leaderboardRepo, authMiddleware }) {
  const router = Router();

  router.get('/', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const category = String(req.query.category || 'rapid');
      const scope = String(req.query.scope || 'global');
      const country = req.query.country ? String(req.query.country) : null;
      const q = req.query.q ? String(req.query.q) : null;
      const limit = req.query.limit ? Number(req.query.limit) : 50;

      if (!VALID_CATEGORIES.has(category)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid leaderboard category.');
      }
      if (!VALID_SCOPES.has(scope)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Invalid leaderboard scope.');
      }
      if (scope === 'friends' && !req.user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Login required for friends leaderboard.');
      }

      const data = leaderboardRepo.getLeaderboard({
        category,
        scope,
        country,
        q,
        viewerUserId: req.user?.id ?? null,
        limit,
      });

      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
