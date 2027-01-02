import { Chess } from 'chess.js';
import { classify, winPercentForTurn } from './review.js';

function uciToSan(fen, uci) {
  if (!fen || !uci || uci.length < 4) return uci || null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.slice(4) || undefined,
    });
    return move ? move.san : uci;
  } catch {
    return uci;
  }
}

function lineToMoverCp(line, turn) {
  if (!line) return 0;
  const sign = turn === 'b' ? -1 : 1;
  if (line.mate !== null && line.mate !== undefined) {
    return (line.mate > 0 ? 10000 : -10000) * sign;
  }
  const cp = line.scoreCp ?? line.cp ?? 0;
  return cp * sign;
}

function normalizeEvalEntry(line) {
  if (!line) return { cp: 0, mate: null };
  if (line.mate !== null && line.mate !== undefined) {
    return { cp: null, mate: line.mate };
  }
  return { cp: line.scoreCp ?? line.cp ?? 0, mate: null };
}

export function reviewCoachMove({
  fenBefore,
  move,
  beforeLine,
  afterLine,
  bestUci = null,
}) {
  const turn = fenBefore?.split(' ')[1] === 'b' ? 'b' : 'w';
  const sideLabel = turn === 'w' ? 'White' : 'Black';
  const san = move?.san || move?.uci || 'that move';
  const playedUci = String(move?.uci || '').toLowerCase();
  const topUci = String(bestUci || beforeLine?.pv?.[0] || '').toLowerCase();
  const isBest = Boolean(topUci && playedUci && topUci === playedUci);

  const beforeEntry = normalizeEvalEntry(beforeLine);
  const afterEntry = normalizeEvalEntry(afterLine);
  const winBefore = winPercentForTurn(beforeEntry, turn);
  const winAfter = winPercentForTurn(afterEntry, turn);
  const loss = Math.max(0, winBefore - winAfter);
  const cpLoss = Math.max(0, lineToMoverCp(beforeLine, turn) - lineToMoverCp(afterLine, turn));
  const pawnLoss = cpLoss / 100;

  let rawLabel = classify(loss, isBest, { winBefore, winAfter });
  // Map engine review labels to the coach's clear 5-tier verdict
  let verdict;
  if (rawLabel === 'brilliant' || rawLabel === 'great' || rawLabel === 'best') {
    verdict = 'best';
  } else if (rawLabel === 'excellent' || rawLabel === 'good') {
    verdict = 'good';
  } else if (rawLabel === 'inaccuracy') {
    verdict = 'inaccuracy';
  } else if (rawLabel === 'mistake') {
    verdict = 'mistake';
  } else {
    verdict = 'blunder';
  }

  const betterSan = !isBest && topUci ? uciToSan(fenBefore, topUci) : null;
  const isMateMissed =
    !isBest &&
    beforeEntry.mate !== null &&
    ((turn === 'w' && beforeEntry.mate > 0) || (turn === 'b' && beforeEntry.mate < 0)) &&
    afterEntry.mate === null;

  let mood = 'happy';
  let text = '';

  if (verdict === 'best') {
    mood = 'happy';
    text = `Best move! ${sideLabel} played ${san}, the top engine choice.`;
  } else if (verdict === 'good') {
    mood = 'neutral';
    text = `Good move (${san}). Solid choice for ${sideLabel}${betterSan && cpLoss >= 30 ? `; ${betterSan} was slightly sharper.` : '.'}`;
  } else if (verdict === 'inaccuracy') {
    mood = 'neutral';
    text = `Inaccuracy (${san}). ${sideLabel} lost a small edge${cpLoss >= 40 ? ` (~${pawnLoss.toFixed(1)} pawns)` : ''}.${betterSan ? ` Better was ${betterSan}.` : ''}`;
  } else if (verdict === 'mistake') {
    mood = 'shocked';
    const why = isMateMissed
      ? 'This missed a forced checkmate.'
      : `This gives up significant advantage${cpLoss >= 80 ? ` (~${pawnLoss.toFixed(1)} pawns)` : ''}.`;
    text = `Mistake (${san}). ${why}${betterSan ? ` Better was ${betterSan}.` : ''}`;
  } else {
    mood = 'shocked';
    const why = isMateMissed
      ? 'This missed a forced checkmate.'
      : `This swings the evaluation sharply against ${sideLabel}${cpLoss >= 150 && cpLoss < 5000 ? ` (~${pawnLoss.toFixed(1)} pawns)` : ''}.`;
    text = `Blunder (${san}). ${why}${betterSan ? ` Better was ${betterSan}.` : ''}`;
  }

  return {
    side: turn,
    sideLabel,
    san,
    verdict,
    mood,
    loss,
    cpLoss,
    betterUci: !isBest && topUci ? topUci : null,
    betterSan,
    text,
  };
}
