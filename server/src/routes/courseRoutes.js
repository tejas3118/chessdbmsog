import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../utils/errors.js';
export function createCourseRoutes({ service, authMiddleware }) {
  const router=Router();
  const idSchema=z.coerce.number().int().positive();
  function id(value) {
    const parsed=idSchema.safeParse(value);
    if (!parsed.success) throw new AppError(400,'INVALID_ID','Invalid ID.');
    return parsed.data;
  }
  router.get('/',authMiddleware.optionalAuth,(req,res) => {
    const parsed=z.object({ q:z.string().max(200).default(''),level:z.string().max(40).default(''),language:z.string().max(40).default('') }).safeParse(req.query);
    if (!parsed.success) throw new AppError(400,'INVALID_QUERY','Invalid filters.');
    const { q,level,language }=parsed.data;
    res.json({ courses:service.list(req.user?.id ?? null,[q,level,language]) });
  });
  router.get('/:id',authMiddleware.optionalAuth,(req,res) => res.json({ course:service.detail(id(req.params.id),req.user?.id ?? null) }));
  router.post('/:id/enroll',authMiddleware.requireAuth,(req,res) => {
    service.enroll(req.user.id,id(req.params.id)); res.json({ ok:true });
  });
  router.post('/:id/lessons/:lessonId/complete',authMiddleware.requireAuth,(req,res) => {
    service.complete(req.user.id,id(req.params.id),id(req.params.lessonId)); res.json({ ok:true });
  });
  router.put('/:id/review',authMiddleware.requireAuth,(req,res) => {
    const parsed=z.object({ rating:z.number().int().min(1).max(5),review:z.string().max(2000).default('') }).safeParse(req.body);
    if (!parsed.success) throw new AppError(400,'INVALID_REVIEW','Rating must be 1–5 and review at most 2000 characters.');
    service.review(req.user.id,id(req.params.id),parsed.data.rating,parsed.data.review); res.json({ ok:true });
  });
  return router;
}

