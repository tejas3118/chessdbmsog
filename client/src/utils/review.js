import { Chess } from 'chess.js';

const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Scores are always from White's perspective. Mate scores saturate the curve.
export function winPercent({ cp = 0, mate = null } = {}) {
  if (mate !== null) return mate > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function winPercentForTurn(entry, turn = 'w') {
  const whitePct = winPercent(entry);
  return turn === 'w' ? whitePct : 100 - whitePct;
}

export function moveAccuracy(before, after) {
  return clamp(103.1668 * Math.exp(-0.04354 * Math.max(0, before - after)) - 3.1669, 0, 100);
}

/**
 * Returns true when `move` sacrifices a non-pawn, non-king piece (N/B/R/Q)
 * such that the opponent can immediately capture it either undefended or
 * with a strictly lower-value piece/pawn for a net gain of at least 2 points.
 */
export function isPieceSacrifice(fenBefore, move) {
  if (!fenBefore || !move) return false;
  let before;
  try {
    before = new Chess(fenBefore);
  } catch {
    return false;
  }

  let played;
  try {
    if (typeof move === 'string') {
      played = before.move(move);
    } else if (move.san) {
      played = before.move(move.san);
    } else if (move.uci && move.uci.length >= 4) {
      played = before.move({
        from: move.uci.slice(0, 2),
        to: move.uci.slice(2, 4),
        ...(move.uci.length > 4 ? { promotion: move.uci[4] } : {}),
      });
    } else {
      return false;
    }
  } catch {
    return false;
  }

  if (!played || played.promotion || before.isCheckmate()) return false;
  if (!['n', 'b', 'r', 'q'].includes(played.piece)) return false;

  const movedVal = PIECE_VALUES[played.piece] || 0;
  const capturedGain = played.captured ? (PIECE_VALUES[played.captured] || 0) : 0;
  if (movedVal - capturedGain < 2) return false;

  const oppCaptures = before
    .moves({ verbose: true })
    .filter((m) => m.to === played.to && m.captured);
  if (oppCaptures.length === 0) return false;

  const cheapestAttacker = Math.min(
    ...oppCaptures.map((m) => PIECE_VALUES[m.piece] || 99)
  );

  // Attacked by a strictly lower-value piece/pawn (e.g., pawn captures bishop/rook)
  if (cheapestAttacker < movedVal) return true;

  // Or left undefended against an opponent capture (e.g., Bxh7+ Kxh7, Qxf7+ Kxf7)
  const moverColor = played.color;
  const oppColor = moverColor === 'w' ? 'b' : 'w';
  const isDefended = before.isAttacked(played.to, moverColor);
  const isAttackedByOpp = before.isAttacked(played.to, oppColor);
  return isAttackedByOpp && !isDefended;
}

export function classify(loss, isBest = false, context = {}) {
  if (loss >= 30) return 'blunder';
  if (loss >= 20) return 'miss';
  if (loss >= 12) return 'mistake';
  if (loss >= 6) return 'inaccuracy';

  const {
    isSacrifice = false,
    isOnlyMove = false,
    pvGap = 0,
    winBefore = 50,
    winAfter = 50,
    legalMovesCount = null,
  } = context || {};

  const soundPosition = winAfter >= 45 && winBefore >= 20;

  // Brilliant: a sound piece sacrifice
  if (isSacrifice && loss < 3 && soundPosition) {
    return 'brilliant';
  }

  // Great: the only move that keeps the advantage (or saves equality)
  const notForced = legalMovesCount === null || legalMovesCount > 1;
  if (isBest && notForced && (isOnlyMove || pvGap >= 15) && soundPosition) {
    return 'great';
  }

  if (isBest) return 'best';
  if (loss >= 3) return 'good';
  return 'excellent';
}

export function summarise(
  series,
  moves,
  initialTurn = 'w',
  initialFen = null,
  secondBestSeries = null
) {
  if (series.length !== moves.length + 1) throw new Error('Incomplete evaluation series.');
  const totals = { w: [], b: [] };
  const counts = { w: {}, b: {} };
  let turn = initialTurn;

  const classifications = moves.map((move, i) => {
    const beforeWhite = winPercent(series[i]);
    const afterWhite = winPercent(series[i + 1]);
    const winBefore = turn === 'w' ? beforeWhite : 100 - beforeWhite;
    const winAfter = turn === 'w' ? afterWhite : 100 - afterWhite;
    const loss = Math.max(0, winBefore - winAfter);
    const accuracy = moveAccuracy(winBefore, winAfter);
    const isBest = Boolean(move.uci && series[i].bestmove === move.uci);

    const fenBefore =
      i === 0
        ? initialFen
        : (moves[i - 1]?.fen_after ?? moves[i - 1]?.fen ?? null);

    let legalMovesCount = null;
    if (fenBefore) {
      try {
        legalMovesCount = new Chess(fenBefore).moves().length;
      } catch {
        legalMovesCount = null;
      }
    }

    let pvGap = 0;
    const secondBest = secondBestSeries?.[i] || null;
    if (secondBest) {
      const bestLinePct = winPercentForTurn(series[i], turn);
      const secondLinePct = winPercentForTurn(secondBest, turn);
      pvGap = Math.max(0, bestLinePct - secondLinePct);
    }

    const isSacrifice = fenBefore ? isPieceSacrifice(fenBefore, move) : false;

    const classification = classify(loss, isBest, {
      isSacrifice,
      pvGap,
      winBefore,
      winAfter,
      legalMovesCount,
    });

    totals[turn].push(accuracy);
    counts[turn][classification] = (counts[turn][classification] || 0) + 1;
    const entry = { ply: move.ply, classification };
    turn = turn === 'w' ? 'b' : 'w';
    return entry;
  });

  const average = (values) =>
    values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

  return {
    eval_series: series,
    white_accuracy: average(totals.w),
    black_accuracy: average(totals.b),
    classifications,
    counts,
  };
}

export function getPlayerCounts(review, moves = [], playerColor = 'w', initialTurn = 'w') {
  if (!review) return null;
  if (review.counts?.[playerColor]) {
    return {
      brilliant: review.counts[playerColor].brilliant || 0,
      great: review.counts[playerColor].great || 0,
      best: review.counts[playerColor].best || 0,
      excellent: review.counts[playerColor].excellent || 0,
      good: review.counts[playerColor].good || 0,
      inaccuracy: review.counts[playerColor].inaccuracy || 0,
      mistake: review.counts[playerColor].mistake || 0,
      miss: review.counts[playerColor].miss || 0,
      blunder: review.counts[playerColor].blunder || 0,
    };
  }

  const out = {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    blunder: 0,
  };
  const list = review.classifications || [];
  let turn = initialTurn;
  for (let i = 0; i < Math.max(list.length, moves.length); i += 1) {
    const cls = list[i]?.classification;
    if (turn === playerColor && cls && Object.hasOwn(out, cls)) {
      out[cls] += 1;
    }
    turn = turn === 'w' ? 'b' : 'w';
  }
  return out;
}
