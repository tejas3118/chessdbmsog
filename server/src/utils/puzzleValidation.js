import { Chess } from 'chess.js';

export function validatePuzzleData({ fen, moves_uci, themes = [] }) {
  if (!fen || !moves_uci) {
    return { valid: false, reason: 'Missing FEN or moves_uci' };
  }

  let chess;
  try {
    chess = new Chess(fen);
  } catch (err) {
    return { valid: false, reason: `Invalid FEN: ${err.message}` };
  }

  const tokens = moves_uci.trim().split(/\s+/).filter(Boolean);
  if (tokens.length < 2) {
    return { valid: false, reason: 'Line must have at least 2 moves (setup + solver)' };
  }

  for (let i = 0; i < tokens.length; i++) {
    const uci = tokens[i];
    try {
      const m = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (!m) {
        return { valid: false, reason: `Illegal move at index ${i}: ${uci}` };
      }
    } catch {
      return { valid: false, reason: `Illegal move at index ${i}: ${uci}` };
    }
  }

  const themeList = Array.isArray(themes)
    ? themes
    : String(themes)
        .split(/\s+/)
        .filter(Boolean);

  const hasMateTheme = themeList.some((t) => /mate/i.test(t));
  const mateInMatch = themeList
    .map((t) => t.match(/^mateIn(\d+)$/i))
    .find(Boolean);

  const endsInCheckmate = chess.isCheckmate();

  if (hasMateTheme) {
    if (tokens.length % 2 !== 0) {
      return {
        valid: false,
        reason: 'Mate puzzle line must end on a solver move (even total moves)',
      };
    }
    if (!endsInCheckmate) {
      return {
        valid: false,
        reason: 'Mate-themed puzzle final position is not checkmate',
      };
    }
    if (mateInMatch) {
      const expectedSolverMoves = Number(mateInMatch[1]);
      const actualSolverMoves = tokens.length / 2;
      if (actualSolverMoves !== expectedSolverMoves) {
        return {
          valid: false,
          reason: `Expected mateIn${expectedSolverMoves} (${expectedSolverMoves} solver moves), got ${actualSolverMoves}`,
        };
      }
    }
  }

  return { valid: true, endsInCheckmate };
}
