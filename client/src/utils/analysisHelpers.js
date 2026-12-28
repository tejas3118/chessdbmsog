import { Chess } from 'chess.js';
import ecoOpenings from '../data/ecoOpenings.json';

export function findOpening(moves = []) {
  if (!Array.isArray(moves) || moves.length === 0) return null;
  const sans = moves.map((m) => (typeof m === 'string' ? m : m.san));
  let best = null;
  for (const entry of ecoOpenings) {
    if (entry.moves.length > sans.length) continue;
    let match = true;
    for (let i = 0; i < entry.moves.length; i++) {
      if (sans[i] !== entry.moves[i]) {
        match = false;
        break;
      }
    }
    if (match && (!best || entry.moves.length > best.moves.length)) {
      best = entry;
    }
  }
  return best ? { eco: best.eco, name: best.name } : null;
}

export function parsePgnOrFen(rawInput) {
  const text = String(rawInput || '').trim();
  if (!text) {
    return { ok: false, error: 'Please paste a PGN or FEN string.' };
  }

  // Try FEN first if it looks like a single-line FEN (at least 4 space-separated parts with '/')
  const parts = text.split(/\s+/);
  if (!text.includes('\n') && parts[0]?.includes('/') && parts.length >= 4 && parts.length <= 6) {
    try {
      const chess = new Chess(text);
      return {
        ok: true,
        kind: 'fen',
        initialFen: chess.fen(),
        moves: [],
      };
    } catch (err) {
      return { ok: false, error: `Invalid FEN: ${err.message}` };
    }
  }

  // Try PGN
  try {
    const chess = new Chess();
    chess.loadPgn(text);
    const verbose = chess.history({ verbose: true });
    if (verbose.length === 0) {
      if (parts[0]?.includes('/')) {
        return { ok: false, error: 'Invalid FEN string.' };
      }
      return { ok: false, error: 'Invalid or empty PGN.' };
    }

    const headerFen = chess.header()?.FEN;
    const startFen = headerFen || new Chess().fen();
    const moves = verbose.map((m, idx) => ({
      ply: idx + 1,
      san: m.san,
      uci: `${m.from}${m.to}${m.promotion || ''}`,
      from: m.from,
      to: m.to,
    }));

    return {
      ok: true,
      kind: 'pgn',
      initialFen: startFen,
      moves,
    };
  } catch (err) {
    return { ok: false, error: `Invalid PGN/FEN: ${err.message}` };
  }
}

export function formatScore(line) {
  if (!line) return '0.0';
  if (line.mate !== null && line.mate !== undefined) {
    if (line.mate > 0) return `M${line.mate}`;
    if (line.mate < 0) return `-M${Math.abs(line.mate)}`;
    return '0.0';
  }
  if (line.scoreCp === null || line.scoreCp === undefined || line.scoreCp === 0) {
    return '0.0';
  }
  const pawns = (line.scoreCp / 100).toFixed(1);
  return line.scoreCp > 0 ? `+${pawns}` : pawns;
}


export function getPositionStatus(fen) {
  const chess = new Chess(fen);
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? '0-1' : '1-0';
    return {
      isGameOver: true,
      kind: 'checkmate',
      label: `Checkmate, ${winner}`,
      whitePercent: winner === '1-0' ? 100 : 0,
      winner,
    };
  }
  if (chess.isStalemate() || chess.isInsufficientMaterial() || chess.isDraw()) {
    return {
      isGameOver: true,
      kind: 'draw',
      label: 'Draw, 0.0',
      whitePercent: 50,
      winner: null,
    };
  }
  return {
    isGameOver: false,
    kind: 'active',
    label: null,
    whitePercent: null,
    winner: null,
  };
}

export function shouldApplyEngineResult(resultRequestId, resultFen, currentRequestId, currentFen) {
  return resultRequestId === currentRequestId && resultFen === currentFen;
}

export function evalBarWhitePercent(line) {
  if (!line) return 50;
  if (line.mate !== null && line.mate !== undefined) {
    return line.mate > 0 ? 100 : 0;
  }
  const cp = Math.max(-1000, Math.min(1000, line.scoreCp ?? 0));
  return Math.round(50 + 50 * (2 / (1 + Math.exp(-0.004 * cp)) - 1));
}
