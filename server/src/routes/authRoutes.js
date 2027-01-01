import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { validateBody } from '../middleware/validate.js';

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const registerSchema = z.object({
  username: z
    .string()
    .min(3)
    .max(20)
    .regex(/^[A-Za-z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
  email: z.string().email(),
  password: passwordRule,
  display_name: z.string().trim().min(1).max(50).optional(),
  skill_level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
});

const loginSchema = z.object({
  usernameOrEmail: z.string().trim().min(1),
  password: z.string().min(1),
  rememberMe: z.boolean().optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

const verifyResetOtpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  otp: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});

const resetPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  resetToken: z.string().trim().min(10, 'Invalid reset session'),
  newPassword: passwordRule,
});

function setSessionCookie(res, token, rememberMe = true) {
  const options = {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
  if (rememberMe) {
    options.maxAge = 30 * 24 * 60 * 60 * 1000;
  }
  res.cookie('sid', token, options);
}

function clearSessionCookie(res) {
  res.clearCookie('sid', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  });
}

export function createAuthRoutes({ authService, authMiddleware, authLimiter, otpLimiter }) {
  const router = Router();
  const limitMiddleware = authLimiter ? [authLimiter] : [];
  const otpLimitMiddleware = otpLimiter ? [otpLimiter] : limitMiddleware;

  router.post(
    '/register',
    ...limitMiddleware,
    validateBody(registerSchema),
    async (req, res, next) => {
      try {
        const { user, token } = await authService.register({
          ...req.validatedBody,
          deviceInfo: req.get('user-agent') || null,
        });
        setSessionCookie(res, token);
        res.status(201).json({ user });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/login',
    ...limitMiddleware,
    validateBody(loginSchema),
    async (req, res, next) => {
      try {
        const { user, token } = await authService.login({
          ...req.validatedBody,
          deviceInfo: req.get('user-agent') || null,
        });
        setSessionCookie(res, token, req.validatedBody.rememberMe ?? true);
        res.json({ user });
      } catch (err) {
        next(err);
      }
    }
  );

  router.post('/logout', authMiddleware.requireAuth, (req, res) => {
    authService.logout(req.sessionId);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.post('/logout-all', authMiddleware.requireAuth, (req, res) => {
    authService.logoutAll(req.user.id);
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  router.post(
    '/forgot-password',
    ...otpLimitMiddleware,
    validateBody(forgotPasswordSchema),
    async (req, res, next) => {
      try {
        const result = await authService.requestPasswordReset(req.validatedBody);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/verify-reset-otp',
    ...otpLimitMiddleware,
    validateBody(verifyResetOtpSchema),
    (req, res, next) => {
      try {
        const result = authService.verifyPasswordResetOtp(req.validatedBody);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  router.post(
    '/reset-password',
    ...otpLimitMiddleware,
    validateBody(resetPasswordSchema),
    async (req, res, next) => {
      try {
        const result = await authService.resetPassword(req.validatedBody);
        clearSessionCookie(res);
        res.json(result);
      } catch (err) {
        next(err);
      }
    }
  );

  return router;
}
