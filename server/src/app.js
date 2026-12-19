import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createSessionRepository } from './repositories/sessionRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createChallengeRepository } from './repositories/challengeRepository.js';
import { createGameRepository } from './repositories/gameRepository.js';
import { createLeaderboardRepository } from './repositories/leaderboardRepository.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createUserRoutes } from './routes/userRoutes.js';
import { createChallengeRoutes } from './routes/challengeRoutes.js';
import { createGameRoutes } from './routes/gameRoutes.js';
import { createLeaderboardRoutes } from './routes/leaderboardRoutes.js';
import { createAuthService } from './services/authService.js';
import { createUserService } from './services/userService.js';
import { createGameService } from './services/gameService.js';
import { createChallengeService } from './services/challengeService.js';
import { AppError } from './utils/errors.js';

export function createApp({ db, enableRateLimit = true } = {}) {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));

  // Request logger: logs only method, path, status, duration (never cookies/bodies/passwords)
  app.use((req, res, next) => {
    if (env.NODE_ENV === 'test') return next();
    const start = Date.now();
    res.on('finish', () => {
      const ms = Date.now() - start;
      console.log(`${req.method} ${req.path} ${res.statusCode} ${ms}ms`);
    });
    return next();
  });

  const userRepo = createUserRepository(db);
  const sessionRepo = createSessionRepository(db);
  const challengeRepo = createChallengeRepository(db);
  const gameRepo = createGameRepository(db);
  const leaderboardRepo = createLeaderboardRepository(db);

  const authService = createAuthService({ db, userRepo, sessionRepo });
  const userService = createUserService({ db, userRepo, sessionRepo });
  const gameService = createGameService({ gameRepo, challengeRepo, userRepo });
  const challengeService = createChallengeService({ challengeRepo, gameService });
  const authMiddleware = createAuthMiddleware(authService);

  const authLimiter = enableRateLimit
    ? rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 10,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (_req, res) => {
          res.status(429).json({
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many authentication attempts. Please try again later.',
            },
          });
        },
      })
    : null;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'healthy' });
  });

  app.get(
    '/api/mod/health',
    authMiddleware.requireRole('moderator'),
    (req, res) => {
      res.json({ ok: true, role: req.user.role });
    }
  );

  app.use(
    '/api/auth',
    createAuthRoutes({ authService, authMiddleware, authLimiter })
  );
  app.use('/api/users', createUserRoutes({ userService, authMiddleware }));
  app.use(
    '/api/challenges',
    createChallengeRoutes({ challengeService, authMiddleware })
  );
  app.use('/api/games', createGameRoutes({ gameService, authMiddleware }));
  app.use(
    '/api/leaderboard',
    createLeaderboardRoutes({ leaderboardRepo, authMiddleware })
  );

  app.locals.services = {
    authService,
    userService,
    gameService,
    challengeService,
    gameRepo,
    challengeRepo,
    userRepo,
    leaderboardRepo,
  };

  app.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Route not found.'));
  });

  app.use(errorHandler);
  return app;
}
