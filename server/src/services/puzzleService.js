import { Chess } from 'chess.js';
import { AppError } from '../utils/errors.js';

function applyUciMove(chess, uci) {
  return chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    promotion: uci.length > 4 ? uci[4] : undefined,
  });
}

export function createPuzzleService({ puzzleRepo, userRepo }) {
  // Keyed by `${sessionKey}:${puzzleId}`
  const activeSessions = new Map();

  function startPuzzleSession(sessionKey, puzzle) {
    const tokens = puzzle.moves_uci.trim().split(/\s+/);
    const chess = new Chess(puzzle.fen);
    const setupMove = applyUciMove(chess, tokens[0]);
    const currentFenAfterSetup = chess.fen();
    const sideToMove = chess.turn();

    // Determine whether the stored line ends in checkmate
    for (let i = 1; i < tokens.length; i++) {
      applyUciMove(chess, tokens[i]);
    }
    const endsInCheckmate = chess.isCheckmate();

    // Track live chess position from setup move onward
    const liveChess = new Chess(currentFenAfterSetup);

    activeSessions.set(`${sessionKey}:${puzzle.id}`, {
      puzzle,
      tokens,
      stepIndex: 1,
      usedHint: false,
      startedAt: Date.now(),
      finished: false,
      endsInCheckmate,
      liveChess,
    });

    return {
      id: puzzle.id,
      fen: currentFenAfterSetup,
      sideToMove,
      lastMove: { from: setupMove.from, to: setupMove.to },
      rating: puzzle.rating,
      daily_date: puzzle.daily_date,
    };
  }

  function getOrStartSession(sessionKey, puzzleId) {
    const key = `${sessionKey}:${puzzleId}`;
    let sess = activeSessions.get(key);
    if (!sess) {
      const puzzle = puzzleRepo.findById(puzzleId);
      if (!puzzle) throw new AppError(404, 'PUZZLE_NOT_FOUND', 'Puzzle not found.');
      startPuzzleSession(sessionKey, puzzle);
      sess = activeSessions.get(key);
    }
    return sess;
  }

  return {
    getById(id) {
      const puzzle = puzzleRepository.findById(id);
      if (!puzzle) return null;
      return { puzzle: serializePuzzle(puzzle) };
    },

    getNext({ userId, sessionKey }) {
      let rating = 1200;
      if (userId) {
        const ratings = userRepo.getRatings(userId);
        const r = ratings.find((x) => x.category === 'puzzle');
        if (r) rating = r.rating;
      }
      const puzzle = puzzleRepo.findNextForUser({ userId, rating });
      if (!puzzle) {
        throw new AppError(404, 'PUZZLE_NOT_FOUND', 'No puzzles available.');
      }
      return { puzzle: startPuzzleSession(sessionKey, puzzle), userPuzzleRating: rating };
    },

    getDaily({ dateStr, userId = null, sessionKey }) {
      const puzzle = puzzleRepo.findDaily(dateStr);
      if (!puzzle) {
        throw new AppError(404, 'PUZZLE_NOT_FOUND', 'No daily puzzle found for that date.');
      }
      const solvedAttempt = puzzleRepo.findSolvedAttempt(userId, puzzle.id);
      if (solvedAttempt) {
        const tokens = puzzle.moves_uci.trim().split(/\s+/);
        const chess = new Chess(puzzle.fen);
        let lastMove = null;
        for (const uci of tokens) {
          const m = applyUciMove(chess, uci);
          lastMove = { from: m.from, to: m.to };
        }
        return {
          puzzle: {
            id: puzzle.id,
            fen: chess.fen(),
            sideToMove: chess.turn(),
            lastMove,
            rating: puzzle.rating,
            daily_date: puzzle.daily_date,
          },
          alreadySolved: true,
          solution: tokens.slice(1),
          themes: puzzleRepo.getThemesForPuzzle(puzzle.id),
          ratingBefore: solvedAttempt.rating_before,
          ratingAfter: solvedAttempt.rating_after,
        };
      }
      return { puzzle: startPuzzleSession(sessionKey, puzzle), alreadySolved: false };
    },

    requestHint({ puzzleId, sessionKey }) {
      const sess = getOrStartSession(sessionKey, puzzleId);
      if (sess.finished) {
        throw new AppError(400, 'PUZZLE_FINISHED', 'Puzzle attempt is already finished.');
      }
      sess.usedHint = true;
      const nextUci = sess.tokens[sess.stepIndex];
      return { from: nextUci.slice(0, 2) };
    },

    submitMove({ puzzleId, uci, userId, sessionKey }) {
      const sess = getOrStartSession(sessionKey, puzzleId);
      if (sess.finished) {
        throw new AppError(400, 'PUZZLE_FINISHED', 'Puzzle attempt is already finished.');
      }

      const expectedUci = sess.tokens[sess.stepIndex];
      const normalized = uci.trim().toLowerCase();

      let isAltMate = false;
      if (normalized !== expectedUci.toLowerCase()) {
        // Allow alternative mating moves on puzzles whose stored line ends in checkmate
        if (sess.endsInCheckmate) {
          try {
            const testChess = new Chess(sess.liveChess.fen());
            applyUciMove(testChess, normalized);
            if (testChess.isCheckmate()) {
              isAltMate = true;
            }
          } catch {
            // illegal move -> stays false
          }
        }

        if (!isAltMate) {
          sess.finished = true;
          const timeMs = Date.now() - sess.startedAt;
          const ratingRes = puzzleRepo.finishAttemptTransaction({
            userId,
            puzzleId: sess.puzzle.id,
            puzzleRating: sess.puzzle.rating,
            solved: false,
            usedHint: sess.usedHint,
            timeMs,
          });
          const themes = puzzleRepo.getThemesForPuzzle(sess.puzzle.id);
          return {
            correct: false,
            done: true,
            solution: sess.tokens.slice(1),
            themes,
            ...ratingRes,
          };
        }
      }

      // Advance liveChess with the accepted move
      applyUciMove(sess.liveChess, normalized);

      // Correct move (or alternative mate)
      sess.stepIndex += 1;
      if (isAltMate || sess.stepIndex >= sess.tokens.length) {
        sess.finished = true;
        const timeMs = Date.now() - sess.startedAt;
        const ratingRes = puzzleRepo.finishAttemptTransaction({
          userId,
          puzzleId: sess.puzzle.id,
          puzzleRating: sess.puzzle.rating,
          solved: true,
          usedHint: sess.usedHint,
          timeMs,
        });
        const themes = puzzleRepo.getThemesForPuzzle(sess.puzzle.id);
        return {
          correct: true,
          done: true,
          usedHint: sess.usedHint,
          solution: sess.tokens.slice(1),
          themes,
          ...ratingRes,
        };
      }

      // Play opponent's reply move
      const replyUci = sess.tokens[sess.stepIndex];
      applyUciMove(sess.liveChess, replyUci);
      sess.stepIndex += 1;
      return {
        correct: true,
        done: false,
        opponentMove: {
          uci: replyUci,
          from: replyUci.slice(0, 2),
          to: replyUci.slice(2, 4),
          promotion: replyUci.length > 4 ? replyUci[4] : undefined,
        },
      };
    },

    getStats(userId) {
      const stats = puzzleRepo.getStats(userId);
      const ratings = userRepo.getRatings(userId);
      const puzzleRating = ratings.find((r) => r.category === 'puzzle')?.rating ?? 1200;
      return { ...stats, puzzleRating };
    },
  };
}
