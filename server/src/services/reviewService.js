import { AppError } from '../utils/errors.js';

export function createReviewService({ reviewRepo }) {
  function finishedGame(id) {
    const game = reviewRepo.findGame(id);
    if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'Game not found.');
    if (game.variant && game.variant !== 'standard') {
      throw new AppError(400, 'VARIANT_REVIEW_UNAVAILABLE', 'Engine review is unavailable for variant games.');
    }
    if (game.status !== 'finished') throw new AppError(409, 'GAME_NOT_FINISHED', 'A finished game is required.');
    return game;
  }
  return {
    get(id) {
      finishedGame(id);
      return reviewRepo.findReview(id);
    },
    save(id, userId, review) {
      const game = finishedGame(id);
      if (userId !== game.white_user_id && userId !== game.black_user_id) {
        throw new AppError(403, 'FORBIDDEN', 'Only participants can save a review.');
      }
      if (review.eval_series.length !== game.moves.length + 1 ||
          review.classifications.length !== game.moves.length ||
          review.classifications.some((m, i) => m.ply !== game.moves[i].ply)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Review positions and classifications must match the game moves.');
      }
      return reviewRepo.saveReview(id, review);
    },
  };
}
