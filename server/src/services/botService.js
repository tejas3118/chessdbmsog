import { Chess } from 'chess.js';
import { AppError } from '../utils/errors.js';

function detectAutoEnding(chess) {
  if (chess.isCheckmate()) {
    return {
      result: chess.turn() === 'w' ? '0-1' : '1-0',
      termination: 'checkmate',
    };
  }
  if (chess.isStalemate()) {
    return { result: '1/2-1/2', termination: 'stalemate' };
  }
  if (chess.isThreefoldRepetition()) {
    return { result: '1/2-1/2', termination: 'threefold_repetition' };
  }
  if (chess.isInsufficientMaterial()) {
    return { result: '1/2-1/2', termination: 'insufficient_material' };
  }
  if (chess.isDraw()) {
    return { result: '1/2-1/2', termination: 'fifty_move' };
  }
  return null;
}

export function createBotService({ botRepo, gameRepo, challengeRepo }) {
  function getOwnedActiveBotGame(gameId, userId) {
    const game = gameRepo.findGameWithDetails(Number(gameId));
    if (!game) {
      throw new AppError(404, 'GAME_NOT_FOUND', 'Game not found.');
    }
    if (!game.bot_id) {
      throw new AppError(400, 'NOT_BOT_GAME', 'This is not a bot game.');
    }
    const humanColor =
      game.white_user_id === userId ? 'w' : game.black_user_id === userId ? 'b' : null;
    if (!humanColor) {
      throw new AppError(403, 'FORBIDDEN', 'You are not a player in this bot game.');
    }
    if (game.status !== 'active') {
      throw new AppError(400, 'GAME_NOT_ACTIVE', 'Game is already finished.');
    }
    return { game, humanColor };
  }

  function applyMoveAndPersist({ game, moveInput }) {
    const chess = new Chess(game.current_fen);
    let move;
    try {
      move = chess.move(moveInput);
    } catch {
      throw new AppError(400, 'ILLEGAL_MOVE', 'Illegal chess move.');
    }

    const fullChess = new Chess(game.initial_fen);
    for (const m of game.moves) {
      fullChess.move(m.san);
    }
    fullChess.move(move.san);

    const newPly = game.moves.length + 1;
    const uci = `${move.from}${move.to}${move.promotion || ''}`;

    gameRepo.recordMoveAndUpdateGame({
      gameId: game.id,
      ply: newPly,
      san: move.san,
      uci,
      fenAfter: fullChess.fen(),
      timeSpentMs: 0,
      pgn: fullChess.pgn(),
      whiteTimeMs: game.white_time_ms,
      blackTimeMs: game.black_time_ms,
    });

    const autoEnd = detectAutoEnding(fullChess);
    let gameOver = null;
    if (autoEnd) {
      gameRepo.finishGameTransaction({
        gameId: game.id,
        result: autoEnd.result,
        termination: autoEnd.termination,
        isRated: false,
        category: game.time_class,
        whiteUserId: game.white_user_id,
        blackUserId: game.black_user_id,
        calculateElo: () => ({}),
      });
      gameOver = autoEnd;
    }

    return {
      move: {
        ply: newPly,
        san: move.san,
        uci,
        from: move.from,
        to: move.to,
        promotion: move.promotion || null,
        fen_after: fullChess.fen(),
      },
      fen: fullChess.fen(),
      pgn: fullChess.pgn(),
      turn: fullChess.turn(),
      gameOver,
    };
  }

  return {
    listBots() {
      return botRepo.listCategoriesWithBots();
    },

    createBotGame({ userId, bot_id, color = 'random', time_control_id = null }) {
      const bot = botRepo.findBotById(bot_id);
      if (!bot) {
        throw new AppError(404, 'BOT_NOT_FOUND', 'Bot not found.');
      }

      let tc = time_control_id ? challengeRepo.findTimeControlById(time_control_id) : null;
      if (!tc) {
        const list = challengeRepo.listTimeControls();
        tc = list.find((t) => t.base_seconds === 600 && t.increment_seconds === 0) || list[0];
      }
      if (!tc) {
        throw new AppError(500, 'NO_TIME_CONTROLS', 'No time controls available.');
      }

      const humanIsWhite =
        color === 'white' ? true : color === 'black' ? false : Math.random() < 0.5;
      const chess = new Chess();
      const baseMs = tc.base_seconds * 1000;

      const row = gameRepo.createBotGame({
        whiteUserId: humanIsWhite ? userId : null,
        blackUserId: humanIsWhite ? null : userId,
        botId: bot.id,
        timeControlId: tc.id,
        initialFen: chess.fen(),
        whiteTimeMs: baseMs,
        blackTimeMs: baseMs,
      });

      return {
        game: {
          ...row,
          time_control_label: tc.label,
          time_class: tc.time_class,
          human_color: humanIsWhite ? 'w' : 'b',
          moves: [],
        },
        bot,
      };
    },

    playHumanMove({ gameId, userId, from, to, promotion }) {
      const { game, humanColor } = getOwnedActiveBotGame(gameId, userId);
      const chess = new Chess(game.current_fen);
      if (chess.turn() !== humanColor) {
        throw new AppError(400, 'NOT_YOUR_TURN', 'It is not your turn.');
      }
      const moveInput = promotion ? { from, to, promotion } : { from, to };
      return applyMoveAndPersist({ game, moveInput });
    },

    playBotReply({ gameId, userId, uci }) {
      const { game, humanColor } = getOwnedActiveBotGame(gameId, userId);
      const botColor = humanColor === 'w' ? 'b' : 'w';
      const chess = new Chess(game.current_fen);
      if (chess.turn() !== botColor) {
        throw new AppError(400, 'NOT_BOT_TURN', 'It is not the bot turn.');
      }
      const trimmed = String(uci || '').trim().toLowerCase();
      if (trimmed.length < 4 || trimmed.length > 5) {
        throw new AppError(400, 'ILLEGAL_MOVE', 'Invalid UCI move.');
      }
      const moveInput = {
        from: trimmed.slice(0, 2),
        to: trimmed.slice(2, 4),
        ...(trimmed.length > 4 ? { promotion: trimmed[4] } : {}),
      };
      return applyMoveAndPersist({ game, moveInput });
    },

    resignBotGame({ gameId, userId }) {
      const { game, humanColor } = getOwnedActiveBotGame(gameId, userId);
      const result = humanColor === 'w' ? '0-1' : '1-0';
      gameRepo.finishGameTransaction({
        gameId: game.id,
        result,
        termination: 'resignation',
        isRated: false,
        category: game.time_class,
        whiteUserId: game.white_user_id,
        blackUserId: game.black_user_id,
        calculateElo: () => ({}),
      });
      return { status: 'finished', result, termination: 'resignation' };
    },

    undoMovePair({ gameId, userId }) {
      const { game, humanColor } = getOwnedActiveBotGame(gameId, userId);
      const totalPlies = game.moves.length;
      if (totalPlies === 0) {
        return { fen: game.initial_fen, pgn: '', moves: [] };
      }

      // Remove last 2 plies if it's human's turn and >=2 plies exist; otherwise remove 1 ply to get back to human's turn
      const chessCheck = new Chess(game.current_fen);
      const removeCount = chessCheck.turn() === humanColor && totalPlies >= 2 ? 2 : 1;
      const keepCount = Math.max(0, totalPlies - removeCount);

      const keptMoves = game.moves.slice(0, keepCount);
      const rebuild = new Chess(game.initial_fen);
      for (const m of keptMoves) {
        rebuild.move(m.san);
      }

      gameRepo.undoBotMoves({
        gameId: game.id,
        minPlyToKeep: keepCount,
        fenAfter: rebuild.fen(),
        pgn: rebuild.pgn(),
      });

      return {
        fen: rebuild.fen(),
        pgn: rebuild.pgn(),
        turn: rebuild.turn(),
        moves: keptMoves,
      };
    },
  };
}
