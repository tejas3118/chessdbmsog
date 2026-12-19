import { AppError } from '../utils/errors.js';

export function createAuthMiddleware(authService) {
  function attachSession(req) {
    if (req.authChecked) return;
    req.authChecked = true;
    const token = req.cookies?.sid;
    const session = authService.authenticateToken(token);
    if (session) {
      req.user = session.user;
      req.sessionId = session.sessionId;
    } else {
      req.user = null;
      req.sessionId = null;
    }
  }

  function optionalAuth(req, _res, next) {
    attachSession(req);
    next();
  }

  function requireAuth(req, _res, next) {
    attachSession(req);
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
    }
    return next();
  }

  function requireRole(...allowedRoles) {
    return (req, _res, next) => {
      attachSession(req);
      if (!req.user) {
        return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      }
      const role = req.user.role;
      const isAllowed =
        role === 'admin' || allowedRoles.includes(role);
      if (!isAllowed) {
        return next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions.'));
      }
      return next();
    };
  }

  return { optionalAuth, requireAuth, requireRole };
}
