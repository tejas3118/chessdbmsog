import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const createBotGameSchema = z.object({
  bot_id: z.number().int().positive(),
  color: z.enum(['white', 'black', 'random']).default('random'),
  time_control_id: z.number().int().positive().nullable().optional(),
});

const botMoveSchema = z.object({
  from: z.string().length(2),
  to: z.string().length(2),
  promotion: z.enum(['q', 'r', 'b', 'n']).optional(),
});

const botReplySchema = z.object({
  uci: z.string().trim().min(4).max(5),
});

export function createGameRoutes({ gameService, botService, authMiddleware }) {
  const router = Router();

  router.get('/active', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const game = gameService.getActiveGameForUser(req.user.id);
      res.json({ game });
    } catch (err) {
      next(err);
    }
  });

  router.post('/coach', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const { human_color, result, termination, moves = [] } = req.body || {};
      const data = gameService.saveCoachGame({
        userId: req.user.id,
        humanColor: human_color === 'b' ? 'b' : 'w',
        result,
        termination,
        moves,
      });
      res.status(201).json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/bot',
    authMiddleware.requireAuth,
    validateBody(createBotGameSchema),
    (req, res, next) => {
      try {
        const data = botService.createBotGame({
          userId: req.user.id,
          ...req.validatedBody,
        });
        res.status(201).json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/bot-move',
    authMiddleware.requireAuth,
    validateBody(botMoveSchema),
    (req, res, next) => {
      try {
        const data = botService.playHumanMove({
          gameId: req.params.id,
          userId: req.user.id,
          ...req.validatedBody,
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/:id/bot-reply',
    authMiddleware.requireAuth,
    validateBody(botReplySchema),
    (req, res, next) => {
      try {
        const data = botService.playBotReply({
          gameId: req.params.id,
          userId: req.user.id,
          uci: req.validatedBody.uci,
        });
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/:id/bot-undo', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const data = botService.undoMovePair({
        gameId: req.params.id,
        userId: req.user.id,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.post('/:id/resign', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const data = botService.resignBotGame({
        gameId: req.params.id,
        userId: req.user.id,
      });
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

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
