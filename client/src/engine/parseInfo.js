/**
 * Pure parser for UCI `info ...` and `bestmove ...` lines.
 */
export function parseUciLine(rawLine) {
  if (typeof rawLine !== 'string') return null;
  const line = rawLine.trim();
  if (!line) return null;

  if (line.startsWith('bestmove ')) {
    const parts = line.split(/\s+/);
    const bestmove = parts[1] && parts[1] !== '(none)' ? parts[1] : null;
    return { type: 'bestmove', bestmove };
  }

  if (!line.startsWith('info ')) return null;

  const tokens = line.split(/\s+/);
  // Ignore info lines without a pv (e.g. currmove / string / nps-only lines)
  const pvIdx = tokens.indexOf('pv');
  if (pvIdx === -1 || pvIdx === tokens.length - 1) {
    return null;
  }

  let depth = null;
  let multipv = 1;
  let scoreCp = null;
  let mate = null;

  for (let i = 1; i < pvIdx; i++) {
    const tok = tokens[i];
    if (tok === 'depth' && i + 1 < pvIdx) {
      depth = Number(tokens[++i]);
    } else if (tok === 'multipv' && i + 1 < pvIdx) {
      multipv = Number(tokens[++i]);
    } else if (tok === 'score' && i + 2 < pvIdx) {
      const kind = tokens[i + 1];
      const val = Number(tokens[i + 2]);
      if (kind === 'cp' && !Number.isNaN(val)) {
        scoreCp = val;
      } else if (kind === 'mate' && !Number.isNaN(val)) {
        mate = val;
      }
      i += 2;
    }
  }

  if (scoreCp === null && mate === null) {
    return null;
  }

  const pv = tokens.slice(pvIdx + 1);
  return {
    type: 'info',
    multipv,
    depth: depth ?? 0,
    scoreCp,
    mate,
    pv,
  };
}

/**
 * Normalizes UCI score (which is always from side-to-move's perspective)
 * to White's perspective.
 */
export function normalizeScoreForWhite(info, sideToMove) {
  const sign = sideToMove === 'b' ? -1 : 1;
  return {
    ...info,
    scoreCp: info.scoreCp !== null ? info.scoreCp * sign : null,
    mate: info.mate !== null ? info.mate * sign : null,
  };
}
