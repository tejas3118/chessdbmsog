import { Chess } from 'chess.js';

const listeners = new Set();

export function notifyIllegalMove(message = 'Illegal move') {
  if (!message) return;
  for (const cb of listeners) {
    cb(message);
  }
}

export function subscribeIllegalMove(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function sqCoords(sq) {
  return [sq.charCodeAt(0) - 97, Number(sq[1]) - 1];
}

function isPathClear(chess, from, to) {
  const [f1, r1] = sqCoords(from);
  const [f2, r2] = sqCoords(to);
  const df = Math.sign(f2 - f1);
  const dr = Math.sign(r2 - r1);
  let f = f1 + df;
  let r = r1 + dr;
  while (f !== f2 || r !== r2) {
    const sq = `${String.fromCharCode(97 + f)}${r + 1}`;
    if (chess.get(sq)) return false;
    f += df;
    r += dr;
  }
  return true;
}

function isPseudoLegalMove(chess, piece, from, to) {
  const target = chess.get(to);
  if (target && target.color === piece.color) return false;
  const [f1, r1] = sqCoords(from);
  const [f2, r2] = sqCoords(to);
  const df = Math.abs(f2 - f1);
  const dr = Math.abs(r2 - r1);

  if (piece.type === 'k') {
    return df <= 1 && dr <= 1 && (df + dr > 0);
  }
  if (piece.type === 'n') {
    return (df === 1 && dr === 2) || (df === 2 && dr === 1);
  }
  if (piece.type === 'b') {
    return df === dr && df > 0 && isPathClear(chess, from, to);
  }
  if (piece.type === 'r') {
    return (df === 0 || dr === 0) && (df + dr > 0) && isPathClear(chess, from, to);
  }
  if (piece.type === 'q') {
    return (df === dr || df === 0 || dr === 0) && (df + dr > 0) && isPathClear(chess, from, to);
  }
  if (piece.type === 'p') {
    const dir = piece.color === 'w' ? 1 : -1;
    const startRank = piece.color === 'w' ? 1 : 6;
    if (df === 0 && !target) {
      if (r2 - r1 === dir) return true;
      if (r1 === startRank && r2 - r1 === 2 * dir && isPathClear(chess, from, to)) return true;
    }
    if (df === 1 && r2 - r1 === dir && target && target.color !== piece.color) {
      return true;
    }
    return false;
  }
  return false;
}

function wouldLeaveKingInCheck(fen, piece, from, to) {
  const oppColor = piece.color === 'w' ? 'b' : 'w';
  try {
    const copy = new Chess(fen);
    if (piece.type === 'k') {
      copy.remove(from);
      copy.remove(to);
      copy.put({ type: 'k', color: piece.color }, to);
      return copy.isAttacked(to, oppColor);
    }

    copy.remove(from);
    copy.remove(to);
    copy.put(piece, to);
    const board = copy.board();
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const sq = board[r][c];
        if (sq && sq.type === 'k' && sq.color === piece.color) {
          return copy.isAttacked(sq.square, oppColor);
        }
      }
    }
  } catch {
    return false;
  }
  return false;
}

/**
 * Returns `null` if the move is legal (or dropped back on its own square).
 * Otherwise returns a user-friendly message explaining why the move is illegal.
 */
export function getIllegalMoveMessage({
  fen,
  from,
  to,
  variant = 'standard',
  checkSquare = null,
  getLegalTargets = null,
}) {
  if (!from || !to || from === to) return null;

  // Variant-aware legality check for Chess960 using the caller's chessops targets
  if (variant === 'chess960') {
    if (typeof getLegalTargets === 'function') {
      const legal = getLegalTargets(from).some((t) => t.square === to);
      if (legal) return null;
    }
    return checkSquare ? 'Your king is in check' : 'Illegal move';
  }

  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return 'Illegal move';
  }

  const piece = chess.get(from);
  if (!piece) return 'Illegal move';

  // If moving out of turn (e.g. wrong color piece dragged), report illegal move
  if (piece.color !== chess.turn()) {
    return chess.inCheck() ? 'Your king is in check' : 'Illegal move';
  }

  const legalMoves = chess.moves({ square: from, verbose: true });
  if (legalMoves.some((m) => m.to === to)) {
    return null;
  }

  if (chess.inCheck()) {
    return 'Your king is in check';
  }

  if (isPseudoLegalMove(chess, piece, from, to) && wouldLeaveKingInCheck(fen, piece, from, to)) {
    return 'That would leave your king in check';
  }

  return 'Illegal move';
}
