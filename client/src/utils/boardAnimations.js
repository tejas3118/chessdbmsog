export const BOARD_ANIMATION_MS = 220;
export const BOARD_ILLEGAL_SHAKE_MS = 260;

const PIECE_UNICODE = {
  wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
  bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
};

export function getPieceUnicode(pieceCode) {
  return PIECE_UNICODE[pieceCode] || '';
}

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function getBoardAnimationDuration(preferences) {
  if (prefersReducedMotion()) return 0;
  if (preferences && preferences.animations_enabled === false) return 0;
  return BOARD_ANIMATION_MS;
}

export function isValidSquare(sq) {
  return typeof sq === 'string' && /^[a-h][1-8]$/.test(sq);
}

export function squareToPercent(square, orientation = 'white') {
  const fileIdx = square.charCodeAt(0) - 97;
  const rankIdx = Number(square[1]) - 1;
  const left = (orientation === 'white' ? fileIdx : 7 - fileIdx) * 12.5;
  const top = (orientation === 'white' ? 7 - rankIdx : rankIdx) * 12.5;
  return { left, top };
}

export function parseFenPlacement(fen) {
  const map = {};
  if (typeof fen !== 'string' || !fen) return map;
  const placement = fen.split(' ')[0];
  const rows = placement.split('/');
  if (rows.length !== 8) return map;

  for (let r = 0; r < 8; r += 1) {
    const rank = 8 - r;
    let file = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
      } else {
        const isUpper = ch === ch.toUpperCase();
        const color = isUpper ? 'w' : 'b';
        const type = ch.toUpperCase();
        if (file < 8 && 'PNBRQK'.includes(type)) {
          map[`${String.fromCharCode(97 + file)}${rank}`] = `${color}${type}`;
        }
        file += 1;
      }
    }
  }
  return map;
}

export function detectBoardEffects(prevFen, nextFen) {
  if (!prevFen || !nextFen || prevFen === nextFen) {
    return { captured: null, promotion: null };
  }

  const prevBoard = parseFenPlacement(prevFen);
  const nextBoard = parseFenPlacement(nextFen);
  const prevKeys = Object.keys(prevBoard);
  const nextKeys = Object.keys(nextBoard);
  if (prevKeys.length === 0 || nextKeys.length === 0) {
    return { captured: null, promotion: null };
  }

  const removed = [];
  const added = [];
  const replaced = [];

  for (const sq of prevKeys) {
    const p = prevBoard[sq];
    const n = nextBoard[sq];
    if (!n) {
      removed.push({ square: sq, piece: p });
    } else if (n !== p) {
      replaced.push({ square: sq, fromPiece: p, toPiece: n });
    }
  }

  for (const sq of nextKeys) {
    if (!prevBoard[sq]) {
      added.push({ square: sq, piece: nextBoard[sq] });
    }
  }

  const totalChanged = removed.length + added.length + replaced.length;
  // Ignore resets, initial loads, or jumping across multiple moves in review
  if (totalChanged === 0 || totalChanged > 4) {
    return { captured: null, promotion: null };
  }

  let captured = null;
  // Regular capture: piece of opposite color replaced on destination square
  const captureHit = replaced.find((r) => r.fromPiece[0] !== r.toPiece[0]);
  if (captureHit) {
    captured = { square: captureHit.square, piece: captureHit.fromPiece };
  } else if (removed.length === 2 && added.length === 1 && replaced.length === 0) {
    // En passant: two pawns removed (one each color), one pawn added on destination
    const movingPiece = added[0].piece;
    if (movingPiece[1] === 'P') {
      const epVictim = removed.find(
        (r) => r.piece[1] === 'P' && r.piece[0] !== movingPiece[0]
      );
      if (epVictim) {
        captured = { square: epVictim.square, piece: epVictim.piece };
      }
    }
  }

  let promotion = null;
  const promoCandidates = [
    ...added.map((a) => ({ square: a.square, piece: a.piece })),
    ...replaced.map((r) => ({ square: r.square, piece: r.toPiece })),
  ];
  for (const dest of promoCandidates) {
    const color = dest.piece[0];
    const type = dest.piece[1];
    const destRank = dest.square[1];
    const expectedDestRank = color === 'w' ? '8' : '1';
    const expectedFromRank = color === 'w' ? '7' : '2';
    if (
      destRank === expectedDestRank &&
      'QRBN'.includes(type) &&
      removed.some((r) => r.piece === `${color}P` && r.square[1] === expectedFromRank)
    ) {
      promotion = { square: dest.square, piece: dest.piece };
      break;
    }
  }

  return { captured, promotion };
}

export function shakeBoardSquare(containerEl, square, preferences) {
  if (!containerEl || !isValidSquare(square)) return;
  if (prefersReducedMotion() || preferences?.animations_enabled === false) return;
  const el = containerEl.querySelector(`[data-square="${square}"]`);
  if (!el || typeof el.animate !== 'function') return;

  el.animate(
    [
      { transform: 'translate3d(0, 0, 0)' },
      { transform: 'translate3d(-4px, 0, 0)' },
      { transform: 'translate3d(4px, 0, 0)' },
      { transform: 'translate3d(-3px, 0, 0)' },
      { transform: 'translate3d(2px, 0, 0)' },
      { transform: 'translate3d(0, 0, 0)' },
    ],
    {
      duration: BOARD_ILLEGAL_SHAKE_MS,
      easing: 'ease-out',
    }
  );
}
