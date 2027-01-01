import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createAuthMiddleware } from './middleware/auth.js';
import { createClubMiddleware } from './middleware/clubAuth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createSessionRepository } from './repositories/sessionRepository.js';
import { createPasswordResetRepository } from './repositories/passwordResetRepository.js';
import { createUserRepository } from './repositories/userRepository.js';
import { createChallengeRepository } from './repositories/challengeRepository.js';
import { createBotRepository } from './repositories/botRepository.js';
import { createClubRepository } from './repositories/clubRepository.js';
import { createFriendshipRepository } from './repositories/friendshipRepository.js';
import { createGameRepository } from './repositories/gameRepository.js';
import { createReviewRepository } from './repositories/reviewRepository.js';
import { createReviewService } from './services/reviewService.js';
import { createReviewRoutes } from './routes/reviewRoutes.js';
import { createModerationRepository } from './repositories/moderationRepository.js';
import { createModerationService } from './services/moderationService.js';
import { createModerationRoutes } from './routes/moderationRoutes.js';
import { createLeaderboardRepository } from './repositories/leaderboardRepository.js';
import { createMessageRepository } from './repositories/messageRepository.js';
import { createNotificationRepository } from './repositories/notificationRepository.js';
import { createPuzzleRepository } from './repositories/puzzleRepository.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import { createUserRoutes } from './routes/userRoutes.js';
import { createChallengeRoutes } from './routes/challengeRoutes.js';
import { createBotRoutes } from './routes/botRoutes.js';
import { createClubRoutes } from './routes/clubRoutes.js';
import { createFriendRoutes } from './routes/friendRoutes.js';
import { createGameRoutes } from './routes/gameRoutes.js';
import { createLeaderboardRoutes } from './routes/leaderboardRoutes.js';
import { createMessageRoutes } from './routes/messageRoutes.js';
import { createNotificationRoutes } from './routes/notificationRoutes.js';
import { createPuzzleRoutes } from './routes/puzzleRoutes.js';
import { createPuzzleModesRoutes } from './routes/puzzleModesRoutes.js';
import { createLessonRoutes } from './routes/lessonRoutes.js';
import { createCourseRepository } from './repositories/courseRepository.js';
import { createCourseService } from './services/courseService.js';
import { createCourseRoutes } from './routes/courseRoutes.js';
import { createOpeningRoutes } from './routes/openingRoutes.js';
import { createAuthService } from './services/authService.js';
import { createEmailService } from './services/emailService.js';
import { createUserService } from './services/userService.js';
import { createGameService } from './services/gameService.js';
import { createChallengeService } from './services/challengeService.js';
import { createBotService } from './services/botService.js';
import { createClubService } from './services/clubService.js';
import { createNotificationService } from './services/notificationService.js';
import { createPuzzleService } from './services/puzzleService.js';
import { createSocialService } from './services/socialService.js';
import { AppError } from './utils/errors.js';

export function createApp({ db, enableRateLimit = true, emailService: customEmailService } = {}) {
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
  const passwordResetRepo = createPasswordResetRepository(db);
  const emailService = customEmailService || createEmailService();
  const challengeRepo = createChallengeRepository(db);
  const gameRepo = createGameRepository(db);
  const reviewService = createReviewService({ reviewRepo: createReviewRepository(db) });
  const leaderboardRepo = createLeaderboardRepository(db);
  const friendshipRepo = createFriendshipRepository(db);
  const notificationRepo = createNotificationRepository(db);
  const messageRepo = createMessageRepository(db);
  const puzzleRepo = createPuzzleRepository(db);
  const botRepo = createBotRepository(db);
  const clubRepo = createClubRepository(db);

  const authService = createAuthService({
    db,
    userRepo,
    sessionRepo,
    passwordResetRepo,
    emailService,
  });
  const userService = createUserService({ db, userRepo, sessionRepo, clubRepo });
  const notificationService = createNotificationService({ notificationRepo });
  const gameService = createGameService({ gameRepo, challengeRepo, userRepo });
  const moderationService = createModerationService({ repo: createModerationRepository(db), gameService });
  const puzzleService = createPuzzleService({ puzzleRepo, userRepo });
  const botService = createBotService({ botRepo, gameRepo, challengeRepo });
  const clubService = createClubService({ clubRepo });
  const clubMiddleware = createClubMiddleware(clubRepo);
  const challengeService = createChallengeService({
    challengeRepo,
    gameService,
    friendshipRepo,
    userRepo,
    notificationService,
  });
  const socialService = createSocialService({
    db,
    userRepo,
    friendshipRepo,
    messageRepo,
    notificationService,
    gameService,
  });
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

  const messageLimiter = enableRateLimit
    ? rateLimit({
        windowMs: 60 * 1000,
        max: 30,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (_req, res) => {
          res.status(429).json({
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many messages sent. Please slow down.',
            },
          });
        },
      })
    : null;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'healthy' });
  });

  app.get('/api/search', (req, res, next) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) {
        return res.json({ users: [], clubs: [] });
      }
      const users = userRepo.searchByUsernamePrefix(q, 10);
      const clubs = clubRepo.list({ q, sort: 'members', limit: 10 }).items;
      res.json({ users, clubs });
    } catch (err) {
      next(err);
    }
  });

  app.get(
    '/api/mod/health',
    authMiddleware.requireRole('moderator'),
    (req, res) => {
      res.json({ ok: true, role: req.user.role });
    }
  );

  const otpLimiter = enableRateLimit
    ? rateLimit({
        windowMs: 15 * 60 * 1000,
        max: 10,
        standardHeaders: true,
        legacyHeaders: false,
        handler: (_req, res) => {
          res.status(429).json({
            error: {
              code: 'RATE_LIMITED',
              message: 'Too many password reset attempts. Please try again later.',
            },
          });
        },
      })
    : null;

  app.use(
    '/api/auth',
    createAuthRoutes({ authService, authMiddleware, authLimiter, otpLimiter })
  );
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  app.use('/api/uploads', express.static(path.resolve(__dirname, '../uploads')));
  app.use('/api/users', createUserRoutes({ userService, socialService, authMiddleware }));
  app.use(
    '/api/challenges',
    createChallengeRoutes({ challengeService, authMiddleware })
  );
  app.use('/api', createModerationRoutes({ service: moderationService, authMiddleware }));
  app.use('/api/games', createReviewRoutes({ reviewService, authMiddleware }));
  app.use('/api/games', createGameRoutes({ gameService, botService, authMiddleware }));
  app.use('/api/bots', createBotRoutes({ botService }));
  app.use(
    '/api/leaderboard',
    createLeaderboardRoutes({ leaderboardRepo, authMiddleware })
  );
  app.use('/api/friends', createFriendRoutes({ socialService, authMiddleware }));
  app.use(
    '/api/notifications',
    createNotificationRoutes({ notificationService, authMiddleware })
  );
  app.use(
    '/api/messages',
    createMessageRoutes({ socialService, authMiddleware, messageLimiter })
  );
  app.use('/api/courses', createCourseRoutes({ service: createCourseService({ db, repo: createCourseRepository(db), notificationRepo }), authMiddleware }));
  app.use('/api/lessons', createLessonRoutes({ db, authMiddleware }));
  app.use('/api/openings', createOpeningRoutes({ db }));
  app.use('/api/puzzles', createPuzzleModesRoutes({ db, authMiddleware }));
  app.use(
    '/api/puzzles',
    createPuzzleRoutes({ puzzleService, authMiddleware })
  );
  app.use(
    '/api/clubs',
    createClubRoutes({ clubService, authMiddleware, clubMiddleware })
  );

  app.locals.services = {
    authService,
    emailService,
    userService,
    gameService,
    challengeService,
    notificationService,
    socialService,
    puzzleService,
    clubService,
    gameRepo,
    challengeRepo,
    userRepo,
    leaderboardRepo,
    friendshipRepo,
    notificationRepo,
    messageRepo,
    puzzleRepo,
    clubRepo,
  };

  app.use((_req, _res, next) => {
    next(new AppError(404, 'NOT_FOUND', 'Route not found.'));
  });

  app.use(errorHandler);
  return app;
}
