import { Chess } from 'chess.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';
import { calculateElo } from '../utils/elo.js';
import { KingOfTheHillRules } from '../utils/kingOfTheHillRules.js';
import { ThreeCheckRules } from '../utils/threeCheckRules.js';
import { Chess960Rules } from '../utils/chess960Rules.js';

const STANDARD = 'standard';
const KING_OF_THE_HILL = 'king_of_the_hill';
const THREE_CHECK = 'three_check';
const CHESS960 = 'chess960';

function createRules(variant, fen) {
  if (variant === CHESS960) return new Chess960Rules(fen);
  if (variant === THREE_CHECK) return new ThreeCheckRules(fen);
  return variant === KING_OF_THE_HILL ? new KingOfTheHillRules(fen) : new Chess(fen);
}

const ABORT_TIMEOUT_MS = 30_000;
const ABANDON_TIMEOUT_MS = 60_000;

function hasInsufficientMatingMaterial(chess, color) {
  if (chess instanceof Chess960Rules) {
    return chess.position.hasInsufficientMaterial(color === 'w' ? 'white' : 'black');
  }
  const board = chess.board();
  const pieces = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.color === color && sq.type !== 'k') {
        pieces.push(sq.type);
      }
    }
  }
  if (pieces.length === 0) return true;
  if (pieces.length === 1 && (pieces[0] === 'n' || pieces[0] === 'b')) return true;
  return false;
}

function detectAutoEnding(chess, variant) {
  const winner = chess.variantWinner?.();
  if (winner) return { result: winner === 'w' ? '1-0' : '0-1', termination: variant };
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

export function createGameService({ gameRepo, challengeRepo, userRepo, io = null }) {
  const activeGames = new Map();
  const finishedRecent = new Map(); // gameId -> { whiteUserId, blackUserId, timeControl, isRated, rematchOffers: Set }
  const quickQueue = [];
  let queueTimer = null;
  let ioRef = io;

  function setIo(nextIo) {
    ioRef = nextIo;
  }

  function emitToPlayers(game, event, payload) {
    if (!ioRef) return;
    ioRef.to(`user:${game.whiteUserId}`).to(`user:${game.blackUserId}`).emit(event, payload);
  }

  function clearGameTimers(game) {
    if (game.timers.abortTimer) {
      clearTimeout(game.timers.abortTimer);
      game.timers.abortTimer = null;
    }
    if (game.timers.timeoutTimer) {
      clearTimeout(game.timers.timeoutTimer);
      game.timers.timeoutTimer = null;
    }
    for (const c of ['w', 'b']) {
      if (game.timers.disconnectTimers[c]) {
        clearTimeout(game.timers.disconnectTimers[c]);
        game.timers.disconnectTimers[c] = null;
      }
    }
  }

  function buildGameStatePayload(game) {
    const history = game.chess.history({ verbose: true }).map((m, idx) => ({
      ply: idx + 1,
      san: m.san,
      uci: `${m.from}${m.to}${m.promotion || ''}`,
      ...(game.variant === THREE_CHECK ? { checkCounts: m.checkCounts } : {}),
    }));
    return {
      gameId: game.id,
      fen: game.chess.fen(),
      turn: game.chess.turn(),
      moves: history,
      clocks: { ...game.clocks },
      whiteUserId: game.whiteUserId,
      blackUserId: game.blackUserId,
      timeControl: game.timeControl,
      isRated: game.isRated,
      variant: game.variant,
      ...(game.variant === THREE_CHECK ? { checkCounts: game.chess.checkCounts() } : {}),
      drawOfferBy: game.drawOfferBy,
      server_time: Date.now(),
    };
  }

  function scheduleAbortTimer(game) {
    if (game.timers.abortTimer) clearTimeout(game.timers.abortTimer);
    game.timers.abortTimer = setTimeout(() => {
      abortInternal(game.id);
    }, ABORT_TIMEOUT_MS);
  }

  function scheduleTimeoutTimer(game) {
    if (game.timers.timeoutTimer) clearTimeout(game.timers.timeoutTimer);
    const turn = game.chess.turn();
    const remaining = Math.max(0, game.clocks[turn]);
    game.timers.timeoutTimer = setTimeout(() => {
      const active = activeGames.get(game.id);
      if (!active) return;
      const flaggedColor = active.chess.turn();
      const oppColor = flaggedColor === 'w' ? 'b' : 'w';
      active.clocks[flaggedColor] = 0;

      if ([STANDARD, CHESS960].includes(active.variant) && hasInsufficientMatingMaterial(active.chess, oppColor)) {
        finishGame(active.id, {
          result: '1/2-1/2',
          termination: 'insufficient_material',
        });
      } else {
        finishGame(active.id, {
          result: flaggedColor === 'w' ? '0-1' : '1-0',
          termination: 'timeout',
        });
      }
    }, remaining);
  }

  function abortInternal(gameId) {
    const game = activeGames.get(Number(gameId));
    if (!game) return null;
    clearGameTimers(game);
    activeGames.delete(game.id);
    gameRepo.abortGame(game.id);
    emitToPlayers(game, 'game:over', {
      gameId: game.id,
      status: 'aborted',
      result: null,
      termination: 'aborted',
      ratingChanges: null,
    });
    return { gameId: game.id, status: 'aborted' };
  }

  function finishGame(gameId, { result, termination, beforeRatingUpdateHook = null }) {
    const game = activeGames.get(Number(gameId));
    if (!game || game.finishing) return null;
    game.finishing = true;
    clearGameTimers(game);

    const res = gameRepo.finishGameTransaction({
      gameId: game.id,
      result,
      termination,
      isRated: game.isRated,
      category: game.timeControl.time_class,
      whiteUserId: game.whiteUserId,
      blackUserId: game.blackUserId,
      calculateElo,
      beforeRatingUpdateHook,
    });

    activeGames.delete(game.id);
    finishedRecent.set(game.id, {
      whiteUserId: game.whiteUserId,
      blackUserId: game.blackUserId,
      timeControl: game.timeControl,
      isRated: game.isRated,
      variant: game.variant,
      rematchOffers: new Set(),
    });

    emitToPlayers(game, 'game:over', {
      gameId: game.id,
      status: 'finished',
      result,
      termination,
      ratingChanges: res?.ratingChanges || null,
    });

    return {
      gameId: game.id,
      status: 'finished',
      result,
      termination,
      ratingChanges: res?.ratingChanges || null,
    };
  }

  function cleanupStaleGames(userId = null, opts = {}) {
    return gameRepo.cleanupStaleGames(userId, opts);
  }

  function assertNotInActiveGame(userId) {
    cleanupStaleGames(userId, { closeBotGames: true });
    if (gameRepo.findActiveGameForUser(userId)) {
      throw new AppError(
        409,
        'ALREADY_IN_GAME',
        'You already have an active game.'
      );
    }
  }

  function startNewGame({ whiteUserId, blackUserId, timeControl, isRated, variant = STANDARD }) {
    isRated = variant === STANDARD && Boolean(isRated);
    const chess = createRules(variant);
    const baseMs = timeControl.base_seconds * 1000;
    const row = gameRepo.createGame({
      whiteUserId,
      blackUserId,
      timeControlId: timeControl.id,
      isRated,
      variant,
      initialFen: chess.fen(),
      whiteTimeMs: baseMs,
      blackTimeMs: baseMs,
    });

    const game = {
      id: row.id,
      chess,
      whiteUserId,
      blackUserId,
      timeControl,
      isRated: Boolean(isRated),
      variant,
      clocks: { w: baseMs, b: baseMs },
      lastMoveAt: Date.now(),
      drawOfferBy: null,
      finishing: false,
      timers: {
        abortTimer: null,
        timeoutTimer: null,
        disconnectTimers: { w: null, b: null },
      },
    };

    activeGames.set(game.id, game);
    scheduleAbortTimer(game);

    // Remove both players from quickQueue if queued
    for (let i = quickQueue.length - 1; i >= 0; i--) {
      if (quickQueue[i].userId === whiteUserId || quickQueue[i].userId === blackUserId) {
        quickQueue.splice(i, 1);
      }
    }

    const startPayload = buildGameStatePayload(game);
    emitToPlayers(game, 'game:start', startPayload);
    return startPayload;
  }

  function resolveTimeControl({ time_control_id, base, increment }) {
    if (time_control_id) {
      const tc = challengeRepo.findTimeControlById(time_control_id);
      if (!tc) throw new AppError(404, 'TIME_CONTROL_NOT_FOUND', 'Time control not found.');
      return tc;
    }
    if (base != null && increment != null) {
      return challengeRepo.findOrCreateTimeControl({
        baseSeconds: Number(base),
        incrementSeconds: Number(increment),
      });
    }
    throw new AppError(400, 'INVALID_TIME_CONTROL', 'Provide time_control_id or base+increment.');
  }

  function stopQueueTimerIfEmpty() {
    if (quickQueue.length === 0 && queueTimer) {
      clearInterval(queueTimer);
      queueTimer = null;
    }
  }

  function sweepQueue() {
    const now = Date.now();
    if (env.NODE_ENV === 'development' && quickQueue.length > 0) {
      const details = quickQueue
        .map((q) => {
          const range = 100 + Math.floor(((now - q.joinedAt) / 1000) / 5) * 100;
          return `u${q.userId}(tc=${q.timeControl.id},rated=${q.isRated},r=${q.rating},±${range})`;
        })
        .join(', ');
      console.log(`[queue] size=${quickQueue.length} [${details}]`);
    }

    for (let i = 0; i < quickQueue.length; i++) {
      const a = quickQueue[i];
      const aUser = userRepo.findById(a.userId);
      if (!aUser || aUser.account_status !== 'active' || gameRepo.findActiveGameForUser(a.userId)) {
        quickQueue.splice(i, 1);
        i--;
        continue;
      }

      for (let j = i + 1; j < quickQueue.length; j++) {
        const b = quickQueue[j];
        if (a.userId === b.userId) continue;
        if (a.timeControl.id !== b.timeControl.id || a.isRated !== b.isRated || a.variant !== b.variant) continue;

        const bUser = userRepo.findById(b.userId);
        if (!bUser || bUser.account_status !== 'active' || gameRepo.findActiveGameForUser(b.userId)) {
          quickQueue.splice(j, 1);
          j--;
          continue;
        }

        const waitSec = Math.max((now - a.joinedAt) / 1000, (now - b.joinedAt) / 1000);
        const maxDiff = 100 + Math.floor(waitSec / 5) * 100;
        if (Math.abs(a.rating - b.rating) <= maxDiff) {
          quickQueue.splice(j, 1);
          quickQueue.splice(i, 1);
          stopQueueTimerIfEmpty();

          const whiteFirst = Math.random() < 0.5;
          const game = startNewGame({
            whiteUserId: whiteFirst ? a.userId : b.userId,
            blackUserId: whiteFirst ? b.userId : a.userId,
            timeControl: a.timeControl,
            isRated: a.isRated,
            variant: a.variant,
          });
          return game;
        }
      }
    }

    stopQueueTimerIfEmpty();
    return null;
  }

  function ensureQueueTimer() {
    if (!queueTimer) {
      queueTimer = setInterval(() => {
        sweepQueue();
      }, 1000);
    }
  }

  function joinQueue({ userId, time_control_id, base, increment, is_rated = true, variant = STANDARD }) {
    if (![STANDARD, KING_OF_THE_HILL, THREE_CHECK, CHESS960].includes(variant)) {
      throw new AppError(400, 'INVALID_VARIANT', 'Unknown game variant.');
    }
    assertNotInActiveGame(userId);
    const user = userRepo.findById(userId);
    if (!user || user.account_status !== 'active') {
      throw new AppError(403, 'ACCOUNT_INACTIVE', 'Account cannot queue.');
    }

    const tc = resolveTimeControl({ time_control_id, base, increment });
    const ratings = userRepo.getRatings(userId);
    const ratingRow = ratings.find((r) => r.category === tc.time_class);
    const myRating = ratingRow ? ratingRow.rating : 1200;

    // Remove any existing queue entry for this user
    const existingIdx = quickQueue.findIndex((q) => q.userId === userId);
    if (existingIdx !== -1) quickQueue.splice(existingIdx, 1);

    const now = Date.now();
    quickQueue.push({
      userId,
      rating: myRating,
      timeControl: tc,
      isRated: variant === STANDARD && Boolean(is_rated),
      variant,
      joinedAt: now,
    });

    const matchedGame = sweepQueue();
    if (matchedGame) {
      return { matched: true, game: matchedGame };
    }

    ensureQueueTimer();
    return { matched: false, queued: true };
  }

  function leaveQueue(userId) {
    const idx = quickQueue.findIndex((q) => q.userId === userId);
    if (idx !== -1) quickQueue.splice(idx, 1);
    stopQueueTimerIfEmpty();
  }

  function makeMove({ gameId, userId, from, to, promotion }) {
    const game = activeGames.get(Number(gameId));
    if (!game) {
      throw new AppError(404, 'GAME_NOT_FOUND', 'Active game not found.');
    }

    const playerColor =
      game.whiteUserId === userId ? 'w' : game.blackUserId === userId ? 'b' : null;
    if (!playerColor) {
      throw new AppError(403, 'NOT_PARTICIPANT', 'You are not a player in this game.');
    }
    if (game.chess.turn() !== playerColor) {
      throw new AppError(400, 'NOT_YOUR_TURN', 'It is not your turn.');
    }

    const now = Date.now();
    const elapsed = Math.max(0, now - game.lastMoveAt);
    const currentPlyCount = game.chess.history().length;

    // Clocks run only after both sides have moved once (ply >= 2 completed -> 3rd ply+)
    if (currentPlyCount >= 2) {
      const remaining = game.clocks[playerColor] - elapsed;
      if (remaining <= 0) {
        game.clocks[playerColor] = 0;
        const oppColor = playerColor === 'w' ? 'b' : 'w';
        if ([STANDARD, CHESS960].includes(game.variant) && hasInsufficientMatingMaterial(game.chess, oppColor)) {
          return finishGame(game.id, {
            result: '1/2-1/2',
            termination: 'insufficient_material',
          });
        }
        return finishGame(game.id, {
          result: playerColor === 'w' ? '0-1' : '1-0',
          termination: 'timeout',
        });
      }
      game.clocks[playerColor] = remaining + game.timeControl.increment_seconds * 1000;
    }

    let move;
    try {
      move = game.chess.move(
        promotion ? { from, to, promotion } : { from, to }
      );
    } catch {
      throw new AppError(400, 'ILLEGAL_MOVE', 'Illegal chess move.');
    }

    const newPly = game.chess.history().length;
    game.lastMoveAt = now;
    game.drawOfferBy = null;

    if (newPly === 1) {
      scheduleAbortTimer(game);
    } else if (newPly === 2 && game.timers.abortTimer) {
      clearTimeout(game.timers.abortTimer);
      game.timers.abortTimer = null;
    }

    gameRepo.recordMoveAndUpdateGame({
      gameId: game.id,
      ply: newPly,
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion || ''}`,
      fenAfter: game.chess.fen(),
      timeSpentMs: elapsed,
      pgn: game.chess.pgn(),
      whiteTimeMs: game.clocks.w,
      blackTimeMs: game.clocks.b,
    });

    const autoEnd = detectAutoEnding(game.chess, game.variant);
    const movePayload = {
      gameId: game.id,
      ply: newPly,
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion || ''}`,
      fen: game.chess.fen(),
      gameOver: Boolean(autoEnd),
      clocks: { ...game.clocks },
      server_time: now,
    };
    emitToPlayers(game, 'game:move', movePayload);
    emitToPlayers(game, 'game:state', buildGameStatePayload(game));

    if (autoEnd) {
      return finishGame(game.id, autoEnd);
    }

    if (newPly >= 2) {
      scheduleTimeoutTimer(game);
    }

    return { move: movePayload, state: buildGameStatePayload(game) };
  }

  function abortGame({ gameId, userId }) {
    const game = activeGames.get(Number(gameId));
    if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'Active game not found.');
    if (game.whiteUserId !== userId && game.blackUserId !== userId) {
      throw new AppError(403, 'NOT_PARTICIPANT', 'You are not a player in this game.');
    }
    if (game.chess.history().length >= 2) {
      throw new AppError(400, 'CANNOT_ABORT', 'Cannot abort after both sides have moved.');
    }
    return abortInternal(game.id);
  }

  function resignGame({ gameId, userId }) {
    const game = activeGames.get(Number(gameId));
    if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'Active game not found.');
    const playerColor =
      game.whiteUserId === userId ? 'w' : game.blackUserId === userId ? 'b' : null;
    if (!playerColor) {
      throw new AppError(403, 'NOT_PARTICIPANT', 'You are not a player in this game.');
    }
    return finishGame(game.id, {
      result: playerColor === 'w' ? '0-1' : '1-0',
      termination: 'resignation',
    });
  }

  function offerDraw({ gameId, userId }) {
    const game = activeGames.get(Number(gameId));
    if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'Active game not found.');
    const playerColor =
      game.whiteUserId === userId ? 'w' : game.blackUserId === userId ? 'b' : null;
    if (!playerColor) throw new AppError(403, 'NOT_PARTICIPANT', 'Not a player.');
    game.drawOfferBy = playerColor;
    const oppId = playerColor === 'w' ? game.blackUserId : game.whiteUserId;
    if (ioRef) {
      ioRef.to(`user:${oppId}`).emit('draw:offer', { gameId: game.id, by: playerColor });
    }
    return { ok: true };
  }

  function acceptDraw({ gameId, userId }) {
    const game = activeGames.get(Number(gameId));
    if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'Active game not found.');
    const playerColor =
      game.whiteUserId === userId ? 'w' : game.blackUserId === userId ? 'b' : null;
    if (!playerColor) throw new AppError(403, 'NOT_PARTICIPANT', 'Not a player.');
    if (!game.drawOfferBy || game.drawOfferBy === playerColor) {
      throw new AppError(400, 'NO_DRAW_OFFER', 'No pending draw offer from opponent.');
    }
    return finishGame(game.id, {
      result: '1/2-1/2',
      termination: 'draw_agreement',
    });
  }

  function declineDraw({ gameId, userId }) {
    const game = activeGames.get(Number(gameId));
    if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'Active game not found.');
    const playerColor =
      game.whiteUserId === userId ? 'w' : game.blackUserId === userId ? 'b' : null;
    if (!playerColor) throw new AppError(403, 'NOT_PARTICIPANT', 'Not a player.');
    if (game.drawOfferBy && game.drawOfferBy !== playerColor) {
      game.drawOfferBy = null;
      const oppId = playerColor === 'w' ? game.blackUserId : game.whiteUserId;
      if (ioRef) {
        ioRef.to(`user:${oppId}`).emit('draw:decline', { gameId: game.id });
      }
    }
    return { ok: true };
  }

  function offerRematch({ gameId, userId }) {
    const info = finishedRecent.get(Number(gameId));
    if (!info) throw new AppError(404, 'GAME_NOT_FOUND', 'Finished game not found.');
    if (info.whiteUserId !== userId && info.blackUserId !== userId) {
      throw new AppError(403, 'NOT_PARTICIPANT', 'Not a player.');
    }
    info.rematchOffers.add(userId);
    const oppId = info.whiteUserId === userId ? info.blackUserId : info.whiteUserId;
    if (ioRef) {
      ioRef.to(`user:${oppId}`).emit('rematch:offer', { gameId: Number(gameId), byUserId: userId });
    }
    return { ok: true };
  }

  function acceptRematch({ gameId, userId }) {
    const info = finishedRecent.get(Number(gameId));
    if (!info) throw new AppError(404, 'GAME_NOT_FOUND', 'Finished game not found.');
    const oppId = info.whiteUserId === userId ? info.blackUserId : info.whiteUserId;
    if (!info.rematchOffers.has(oppId)) {
      throw new AppError(400, 'NO_REMATCH_OFFER', 'No rematch offer from opponent.');
    }
    assertNotInActiveGame(userId);
    assertNotInActiveGame(oppId);
    finishedRecent.delete(Number(gameId));
    return startNewGame({
      whiteUserId: info.blackUserId,
      blackUserId: info.whiteUserId,
      timeControl: info.timeControl,
      isRated: info.isRated,
      variant: info.variant,
    });
  }

  function handleSocketDisconnect(userId) {
    leaveQueue(userId);
    const socketCount = ioRef?.sockets?.adapter?.rooms?.get(`user:${userId}`)?.size || 0;
    if (socketCount > 0) return;

    for (const game of activeGames.values()) {
      const color =
        game.whiteUserId === userId ? 'w' : game.blackUserId === userId ? 'b' : null;
      if (!color) continue;
      if (game.timers.disconnectTimers[color]) continue;

      const oppId = color === 'w' ? game.blackUserId : game.whiteUserId;
      if (ioRef) {
        ioRef.to(`user:${oppId}`).emit('game:opponent_disconnected', {
          gameId: game.id,
          graceMs: ABANDON_TIMEOUT_MS,
        });
      }

      game.timers.disconnectTimers[color] = setTimeout(() => {
        const active = activeGames.get(game.id);
        if (!active) return;
        finishGame(active.id, {
          result: color === 'w' ? '0-1' : '1-0',
          termination: 'abandonment',
        });
      }, ABANDON_TIMEOUT_MS);
    }
  }

  function handleSocketConnect(userId) {
    for (const game of activeGames.values()) {
      const color =
        game.whiteUserId === userId ? 'w' : game.blackUserId === userId ? 'b' : null;
      if (!color) continue;
      if (game.timers.disconnectTimers[color]) {
        clearTimeout(game.timers.disconnectTimers[color]);
        game.timers.disconnectTimers[color] = null;
        const oppId = color === 'w' ? game.blackUserId : game.whiteUserId;
        if (ioRef) {
          ioRef.to(`user:${oppId}`).emit('game:opponent_reconnected', { gameId: game.id });
        }
      }
      if (ioRef) {
        ioRef.to(`user:${userId}`).emit('game:state', buildGameStatePayload(game));
      }
    }
  }

  function bootRecovery() {
    cleanupStaleGames(null, { closeBotGames: false });
    const aborted = gameRepo.abortStaleBootGames();
    const rows = gameRepo.findBootActiveGames();
    for (const row of rows) {
      const variant = row.variant || STANDARD;
      const chess = createRules(variant, row.initial_fen);
      for (const m of row.moves) {
        chess.move(m.san);
      }
      const game = {
        id: row.id,
        chess,
        whiteUserId: row.white_user_id,
        blackUserId: row.black_user_id,
        timeControl: {
          id: row.time_control_id,
          label: row.time_control_label,
          time_class: row.time_class,
          base_seconds: row.base_seconds,
          increment_seconds: row.increment_seconds,
        },
        isRated: Boolean(row.is_rated),
        variant,
        clocks: { w: row.white_time_ms, b: row.black_time_ms },
        lastMoveAt: Date.now(),
        drawOfferBy: null,
        finishing: false,
        timers: {
          abortTimer: null,
          timeoutTimer: null,
          disconnectTimers: { w: null, b: null },
        },
      };
      activeGames.set(game.id, game);
      if (row.moves.length < 2) {
        scheduleAbortTimer(game);
      } else {
        scheduleTimeoutTimer(game);
      }
    }
    return { aborted, restored: rows.length };
  }

  function getGame(gameId, viewerUserId = null) {
    const game = gameRepo.findGameWithDetails(Number(gameId));
    if (!game) throw new AppError(404, 'GAME_NOT_FOUND', 'Game not found.');
    if (
      game.status === 'active' &&
      viewerUserId !== game.white_user_id &&
      viewerUserId !== game.black_user_id
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Active games are private to participants.');
    }
    if (game.variant === THREE_CHECK) {
      const rules = new ThreeCheckRules(game.initial_fen);
      const moves = game.moves.map(move => {
        rules.move(move.san);
        return { ...move, check_counts: rules.checkCounts() };
      });
      return { ...game, moves, check_counts: rules.checkCounts() };
    }
    return game;
  }

  function cleanupTimers() {
    for (const game of activeGames.values()) {
      clearGameTimers(game);
    }
    activeGames.clear();
    quickQueue.length = 0;
    if (queueTimer) {
      clearInterval(queueTimer);
      queueTimer = null;
    }
  }

  return {
    setIo,
    cleanupStaleGames,
    resignOrAbortActiveGame(gameId, userId) {
      const res = gameRepo.resignOrAbortActiveGame(gameId, userId);
      if (res.error === 'NOT_FOUND') throw new AppError(404, 'GAME_NOT_FOUND', 'Game not found.');
      if (res.error === 'FORBIDDEN') throw new AppError(403, 'FORBIDDEN', 'Not a participant in this game.');
      activeGames.delete(Number(gameId));
      return res;
    },
    getActiveGameForUser(userId) {
      cleanupStaleGames(userId, { closeBotGames: false });
      return gameRepo.findActiveGameForUser(userId) || null;
    },

    saveCoachGame({ userId, humanColor, result, termination, moves = [] }) {
      const game = gameRepo.createGame({
        whiteUserId: humanColor === 'w' ? userId : null,
        blackUserId: humanColor === 'b' ? userId : null,
        botId: 1,
        timeControlId: 1,
        isRated: false,
        initialFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        whiteTimeMs: 600000,
        blackTimeMs: 600000,
      });
      for (let i = 0; i < moves.length; i++) {
        const m = moves[i];
        gameRepo.recordMove({
          gameId: game.id,
          ply: i + 1,
          san: m.san,
          uci: m.uci,
          fenAfter: m.fen,
          timeSpentMs: 1000,
        });
      }
      gameRepo.finishGame({
        gameId: game.id,
        status: 'finished',
        result: result || '1/2-1/2',
        termination: termination || 'checkmate',
        finalFen: moves.length ? moves[moves.length - 1].fen : 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      });
      return { gameId: game.id };
    },
    startNewGame,
    resolveTimeControl,
    assertNotInActiveGame,
    joinQueue,
    leaveQueue,
    makeMove,
    abortGame,
    resignGame,
    offerDraw,
    acceptDraw,
    declineDraw,
    offerRematch,
    acceptRematch,
    finishGame,
    handleSocketConnect,
    handleSocketDisconnect,
    bootRecovery,
    getGame,
    getArchive({ username, time_class, result, opponent, cursor, limit }) {
      const target = userRepo.findByUsername(username);
      if (!target || target.account_status === 'closed') {
        throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
      }
      let cursorStartedAt = null;
      let cursorId = null;
      if (cursor) {
        const sepIdx = cursor.lastIndexOf('|');
        if (sepIdx > 0) {
          cursorStartedAt = cursor.slice(0, sepIdx);
          cursorId = Number(cursor.slice(sepIdx + 1));
        }
      }
      return gameRepo.findArchive({
        userId: target.id,
        timeClass: time_class || null,
        resultFilter: result || null,
        opponent: opponent || null,
        cursorStartedAt,
        cursorId,
        limit,
      });
    },
    isUserOnline(userId) {
      if (!ioRef) return false;
      const room = ioRef.sockets?.adapter?.rooms?.get(`user:${userId}`);
      return Boolean(room && room.size > 0);
    },
    cleanupTimers,
    onUserBanned(userId, gameIds) {
      for (const id of gameIds) abortInternal(id);
      this.leaveQueue(userId);
      ioRef?.in(`user:${userId}`).disconnectSockets(true);
    },
    _activeGames: activeGames,
  };
}
