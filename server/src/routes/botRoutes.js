import { Router } from 'express';

export function createBotRoutes({ botService }) {
  const router = Router();

  router.get('/', (_req, res, next) => {
    try {
      const categories = botService.listBots();
      res.json({ categories });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
