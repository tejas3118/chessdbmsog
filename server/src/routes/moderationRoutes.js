import { Router } from 'express';
import { z } from 'zod';
import { validateBody } from '../middleware/validate.js';
import { AppError } from '../utils/errors.js';

export function createModerationRoutes({ service, authMiddleware }) {
  const router = Router();
  const handle = fn => (req, res, next) => {
    try { res.json(fn(req)); } catch (e) { next(e); }
  };
  const moderator = authMiddleware.requireRole('moderator');
  const admin = authMiddleware.requireRole('admin');
  router.post('/reports', authMiddleware.requireAuth, validateBody(z.object({
    reported_username: z.string().trim().min(1).max(100),
    reason: z.enum(['cheating','abuse','spam','other']),
    details: z.string().trim().min(1).max(2000),
    game_id: z.number().int().positive().optional(),
  })), handle(req => service.report(req.user.id, req.validatedBody)));
  router.get('/admin/reports', moderator, handle(req => {
    const status = req.query.status || 'queued';
    if (!['queued','reviewed','actioned','dismissed','all'].includes(status)) throw new AppError(400, 'VALIDATION_ERROR', 'Invalid status.');
    return { reports: service.reports(status === 'all' ? null : status) };
  }));
  router.post('/admin/reports/:id/resolve', moderator, validateBody(z.object({
    action: z.enum(['dismiss','warn','ban']),
  })), handle(req => service.resolve(req.params.id, req.user.id, req.user.role, req.validatedBody.action)));
  router.get('/admin/stats', admin, handle(() => service.stats()));
  router.get('/admin/users', admin, handle(req => ({ users: service.users(String(req.query.q || '').slice(0, 100)) })));
  router.post('/admin/users/:id/role', admin, validateBody(z.object({
    role: z.enum(['user','moderator','admin']),
  })), handle(req => service.role(req.params.id, req.validatedBody.role, req.user.id)));
  return router;
}
