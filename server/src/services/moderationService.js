import { AppError } from '../utils/errors.js';

export function createModerationService({ repo, gameService }) {
  return {
    report(reporter, body) {
      const target = repo.userByName(body.reported_username);
      if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Player not found.');
      if (target.id === reporter) throw new AppError(400, 'SELF_REPORT', 'You cannot report yourself.');
      if (body.game_id != null) {
        const game = repo.gameById(body.game_id);
        if (!game || game.status !== 'finished' || ![game.white_user_id, game.black_user_id].includes(target.id)) {
          throw new AppError(400, 'INVALID_GAME', 'Choose a finished game involving the reported player.');
        }
      }
      const id = repo.createReport(reporter, target.id, body.reason, body.details, body.game_id);
      if (id === null) throw new AppError(429, 'REPORT_LIMIT', 'Daily report limit reached.');
      return { id };
    },
    reports: status => repo.reports(status),
    resolve(id, reviewer, role, action) {
      const result = repo.resolve(id, reviewer, action, role);
      if (result.error === 'missing') throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found.');
      if (result.error === 'resolved') throw new AppError(409, 'ALREADY_RESOLVED', 'Report already resolved.');
      if (result.error === 'forbidden') throw new AppError(403, 'FORBIDDEN', 'Cannot ban this account.');
      if (action === 'ban') gameService.onUserBanned(result.userId, result.games);
      return { status: result.status };
    },
    stats: () => repo.stats(),
    users: q => repo.searchUsers(q),
    role(id, role, caller) {
      if (Number(id) === caller) throw new AppError(400, 'SELF_ROLE_CHANGE', 'You cannot change your own role.');
      if (!repo.setRole(id, role)) throw new AppError(404, 'USER_NOT_FOUND', 'Player not found.');
      return { role };
    },
  };
}
