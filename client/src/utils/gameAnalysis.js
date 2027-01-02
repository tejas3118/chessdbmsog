import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { createStockfishEngine } from '../engine/stockfish.js';
import { summarise } from './review.js';

function normalizeMovesWithFen(initialFen, moves) {
  const chess = new Chess(initialFen);
  return moves.map((m, idx) => {
    let fenAfter = m.fen_after ?? m.fen ?? null;
    let uci = m.uci || null;
    try {
      const moveObj = m.san
        ? chess.move(m.san)
        : m.from && m.to
          ? chess.move({ from: m.from, to: m.to, ...(m.promotion ? { promotion: m.promotion } : {}) })
          : m.uci && m.uci.length >= 4
            ? chess.move({
                from: m.uci.slice(0, 2),
                to: m.uci.slice(2, 4),
                ...(m.uci.length > 4 ? { promotion: m.uci[4] } : {}),
              })
            : null;
      if (moveObj) {
        if (!fenAfter) fenAfter = chess.fen();
        if (!uci) uci = `${moveObj.from}${moveObj.to}${moveObj.promotion || ''}`;
      }
    } catch {
      // fall back to supplied values
    }
    return {
      ...m,
      ply: m.ply ?? idx + 1,
      uci,
      fen_after: fenAfter,
    };
  });
}

function lineToEvalEntry(line, turn, bestmove = null) {
  if (!line) {
    return { cp: 0, mate: null, bestmove };
  }
  if (line.mate != null) {
    return {
      cp: null,
      mate: line.mate || (turn === 'w' ? -1 : 1),
      bestmove,
    };
  }
  return {
    cp: Math.round(line.scoreCp ?? 0),
    mate: null,
    bestmove,
  };
}

export async function analyzeGamePositions({
  initialFen,
  moves,
  depth = 12,
  movetime = null,
  multiPv = 2,
  onProgress = null,
  shouldCancel = null,
  createEngine = createStockfishEngine,
}) {
  const normalizedMoves = normalizeMovesWithFen(initialFen, moves);
  const positions = [initialFen, ...normalizedMoves.map((m) => m.fen_after)];
  const initialTurn = initialFen.split(' ')[1] === 'b' ? 'b' : 'w';
  const engine = createEngine();
  const series = [];
  const secondBestSeries = [];

  try {
    for (const fen of positions) {
      if (shouldCancel?.()) return null;
      const chess = new Chess(fen);
      if (chess.isGameOver()) {
        series.push({
          cp: chess.isCheckmate() ? null : 0,
          mate: chess.isCheckmate() ? (chess.turn() === 'w' ? -1 : 1) : null,
          bestmove: null,
        });
        secondBestSeries.push(null);
      } else {
        const evalOpts = { fen, depth, multiPv };
        if (movetime != null) evalOpts.movetime = movetime;
        const result = await engine.evaluate(evalOpts);
        if (shouldCancel?.()) return null;
        const primary = result.lines?.[0];
        if (!primary) throw new Error('Engine returned no evaluation.');
        const bestmove =
          result.bestmove && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(result.bestmove)
            ? result.bestmove
            : null;
        series.push(lineToEvalEntry(primary, chess.turn(), bestmove));

        const secondary = result.lines?.[1] || null;
        secondBestSeries.push(secondary ? lineToEvalEntry(secondary, chess.turn(), null) : null);
      }
      if (onProgress) {
        let partial = null;
        if (series.length >= 2) {
          try {
            partial = summarise(
              series,
              normalizedMoves.slice(0, series.length - 1),
              initialTurn,
              initialFen,
              secondBestSeries
            );
          } catch {
            partial = null;
          }
        }
        onProgress(series.length, positions.length, partial);
      }
    }

    return summarise(series, normalizedMoves, initialTurn, initialFen, secondBestSeries);
  } finally {
    engine.terminate();
  }
}

export async function fetchGameReview(gameId) {
  const data = await apiFetch(`/api/games/${gameId}/review`);
  return data?.review || null;
}

export async function saveGameReview(gameId, review) {
  const { counts, ...payload } = review;
  const data = await apiFetch(`/api/games/${gameId}/review`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data?.review || payload;
}
