import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';

const percent = z.number().min(0).max(100);
const position = z.object({
  cp: z.number().int().min(-100000).max(100000).nullable(),
  mate: z.number().int().min(-10000).max(10000).nullable(),
  bestmove: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/).nullable(),
}).refine(p => (p.cp !== null) !== (p.mate !== null) && p.mate !== 0);
const schema = z.object({
  eval_series: z.array(position).min(1).max(2001),
  white_accuracy: percent,
  black_accuracy: percent,
  classifications: z.array(z.object({
    ply: z.number().int().positive(),
    classification: z.enum(['brilliant', 'great', 'tricky', 'book', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'miss', 'blunder']),
  })).max(2000),
});

export function createReviewRoutes({ reviewService, authMiddleware }) {
  const router = Router();
  router.get('/:id/review', (req, res, next) => {
    try { res.json({ review: reviewService.get(req.params.id) }); } catch (err) { next(err); }
  });
  router.post('/:id/review', authMiddleware.requireAuth, validateBody(schema), (req, res, next) => {
    try { res.json({ review: reviewService.save(req.params.id, req.user.id, req.validatedBody) }); } catch (err) { next(err); }
  });
  return router;
}
