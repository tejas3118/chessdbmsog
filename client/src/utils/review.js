const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

// Scores are always from White's perspective. Mate scores saturate the curve.
export function winPercent({ cp = 0, mate = null } = {}) {
  if (mate !== null) return mate > 0 ? 100 : 0;
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function moveAccuracy(before, after) {
  return clamp(103.1668 * Math.exp(-0.04354 * Math.max(0, before - after)) - 3.1669, 0, 100);
}

export function classify(loss, isBest = false) {
  if (loss >= 30) return 'blunder';
  if (loss >= 20) return 'miss';
  if (loss >= 12) return 'mistake';
  if (loss >= 6) return 'inaccuracy';
  if (isBest) return 'best';
  if (loss >= 3) return 'good';
  return 'excellent';
}

export function summarise(series, moves, initialTurn = 'w') {
  if (series.length !== moves.length + 1) throw new Error('Incomplete evaluation series.');
  const totals = { w: [], b: [] };
  const counts = { w: {}, b: {} };
  let turn = initialTurn;
  const classifications = moves.map((move, i) => {
    const before = winPercent(series[i]);
    const after = winPercent(series[i + 1]);
    const loss = Math.max(0, turn === 'w' ? before - after : after - before);
    const accuracy = moveAccuracy(turn === 'w' ? before : 100 - before, turn === 'w' ? after : 100 - after);
    const classification = classify(loss, Boolean(move.uci && series[i].bestmove === move.uci));
    totals[turn].push(accuracy);
    counts[turn][classification] = (counts[turn][classification] || 0) + 1;
    const entry = { ply: move.ply, classification };
    turn = turn === 'w' ? 'b' : 'w';
    return entry;
  });
  const average = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
  return { eval_series: series, white_accuracy: average(totals.w), black_accuracy: average(totals.b), classifications, counts };
}
