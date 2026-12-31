import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.js';
import { validateBody } from '../middleware/validate.js';
import { synthesizeSpeech } from '../services/ttsService.js';
import { AppError } from '../utils/errors.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const AVATARS_DIR = path.resolve(__dirname, '../../uploads/avatars');

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

function detectImageExt(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  return null;
}

const updateProfileSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3)
    .max(20)
    .regex(/^[A-Za-z0-9_]+$/, 'Username may only contain letters, numbers, and underscores')
    .optional(),
  display_name: z.string().trim().min(1).max(50).optional(),
  country_code: z.string().trim().length(2).nullable().optional(),
  bio: z.string().max(50).nullable().optional(),
  first_name: z.string().trim().max(50).nullable().optional(),
  last_name: z.string().trim().max(50).nullable().optional(),
  location: z.string().trim().max(100).nullable().optional(),
  language: z.string().trim().max(40).nullable().optional(),
  content_language: z.string().trim().max(40).nullable().optional(),
  timezone: z.string().trim().max(60).nullable().optional(),
  otb_type: z.string().trim().max(40).nullable().optional(),
  otb_rating: z.number().int().min(0).max(3500).nullable().optional(),
  about_me: z.string().max(5000).nullable().optional(),
});

const updatePreferencesSchema = z.object({
  board_theme: z.string().min(1).max(40).optional(),
  piece_set: z.string().min(1).max(40).optional(),
  coordinates: z.enum(['none', 'inside', 'outside']).optional(),
  piece_notation: z.enum(['text', 'figurine']).optional(),
  animation_speed: z.string().min(1).max(20).optional(),
  sound_theme: z.string().min(1).max(40).optional(),
  show_legal_moves: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
  highlight_last_move: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
  play_sounds: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
  white_always_on_bottom: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
  sound_volume: z.number().int().min(0).max(100).optional(),
  allow_premoves: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
  auto_queen: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
  coach_id: z.number().int().min(1).max(8).optional(),
  coach_voice: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
  coach_autosave: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const changeEmailSchema = z.object({
  newEmail: z.string().email(),
  password: z.string().min(1),
});

const closeAccountSchema = z.object({
  password: z.string().min(1),
});

export function createUserRoutes({ userService, socialService, authMiddleware }) {
  const router = Router();

  router.get('/coaches', (_req, res, next) => {
    try {
      const coaches = userService.listCoaches ? userService.listCoaches() : [];
      res.json({ coaches });
    } catch (err) {
      next(err);
    }
  });

  router.get('/coaches/:id/lines', (req, res, next) => {
    try {
      const lines = userService.listCoachLines ? userService.listCoachLines(req.params.id) : [];
      res.json({ lines });
    } catch (err) {
      next(err);
    }
  });

  router.post('/tts', async (req, res, next) => {
    try {
      const { text, voice_id } = req.body || {};
      const wav = await synthesizeSpeech({ text, voiceId: voice_id || 'af_heart' });
      res.setHeader('Content-Type', 'audio/wav');
      res.send(wav);
    } catch (err) {
      next(err);
    }
  });

  router.get('/search', (req, res, next) => {
    try {
      const q = req.query.q ? String(req.query.q) : '';
      const users = socialService ? socialService.searchUsers(q) : [];
      res.json({ users });
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', authMiddleware.requireAuth, (req, res, next) => {
    try {
      const data = userService.getMe(req.user.id);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/me',
    authMiddleware.requireAuth,
    validateBody(updateProfileSchema),
    (req, res, next) => {
      try {
        const data = userService.updateProfile(req.user.id, req.validatedBody);
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/me/avatar',
    authMiddleware.requireAuth,
    (req, res, next) => {
      uploadAvatar.single('avatar')(req, res, (err) => {
        if (err) {
          return next(new AppError(400, 'INVALID_UPLOAD', err.message || 'Invalid file upload.'));
        }
        return next();
      });
    },
    (req, res, next) => {
      try {
        if (!req.file) {
          throw new AppError(400, 'INVALID_UPLOAD', 'No image file provided.');
        }
        const ext = detectImageExt(req.file.buffer);
        if (!ext) {
          throw new AppError(400, 'INVALID_FILE_TYPE', 'Only real JPG, PNG, or WEBP images are allowed.');
        }
        fs.mkdirSync(AVATARS_DIR, { recursive: true });
        const filename = `${crypto.randomUUID()}.${ext}`;
        fs.writeFileSync(path.join(AVATARS_DIR, filename), req.file.buffer);
        const avatarUrl = `/api/uploads/avatars/${filename}`;
        const data = userService.updateProfile(req.user.id, { avatar_url: avatarUrl });
        res.json({ avatar_url: avatarUrl, user: data.user });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/me/preferences',
    authMiddleware.requireAuth,
    validateBody(updatePreferencesSchema),
    (req, res, next) => {
      try {
        const data = userService.updatePreferences(req.user.id, req.validatedBody);
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/me/password',
    authMiddleware.requireAuth,
    validateBody(changePasswordSchema),
    async (req, res, next) => {
      try {
        await userService.changePassword(
          req.user.id,
          req.sessionId,
          req.validatedBody
        );
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.patch(
    '/me/email',
    authMiddleware.requireAuth,
    validateBody(changeEmailSchema),
    async (req, res, next) => {
      try {
        const data = await userService.changeEmail(req.user.id, req.validatedBody);
        res.json(data);
      } catch (err) {
        next(err);
      }
    }
  );

  router.delete(
    '/me',
    authMiddleware.requireAuth,
    validateBody(closeAccountSchema),
    async (req, res, next) => {
      try {
        await userService.closeAccount(req.user.id, req.validatedBody);
        res.clearCookie('sid', {
          httpOnly: true,
          sameSite: 'lax',
          secure: env.NODE_ENV === 'production',
          path: '/',
        });
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    }
  );

  router.get('/:username/rating-history', (req, res, next) => {
    try {
      const category = req.query.category ? String(req.query.category) : null;
      const data = userService.getRatingHistory(req.params.username, category);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:username/stats', (req, res, next) => {
    try {
      const data = userService.getDetailedStats(req.params.username);
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:username', authMiddleware.optionalAuth, (req, res, next) => {
    try {
      const data = userService.getPublicProfile(
        req.params.username,
        req.user?.id ?? null
      );
      res.json(data);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
