import { AppError } from '../utils/errors.js';

export function createClubMiddleware(clubRepo) {
  function loadClub(req, _res, next) {
    const slug = req.params.slug;
    const club = clubRepo.findBySlug(slug);
    if (!club) {
      return next(new AppError(404, 'CLUB_NOT_FOUND', 'Club not found.'));
    }
    req.club = club;
    req.clubRole = req.user ? clubRepo.getMemberRole(club.id, req.user.id) : null;
    return next();
  }

  function requireClubRole(...allowedRoles) {
    return (req, _res, next) => {
      if (!req.user || !req.clubRole) {
        return next(
          new AppError(403, 'CLUB_MEMBERS_ONLY', 'Join this club to access member features.')
        );
      }
      if (allowedRoles.length > 0 && !allowedRoles.includes(req.clubRole)) {
        return next(
          new AppError(403, 'FORBIDDEN', 'Insufficient club permissions.')
        );
      }
      return next();
    };
  }

  return { loadClub, requireClubRole };
}
