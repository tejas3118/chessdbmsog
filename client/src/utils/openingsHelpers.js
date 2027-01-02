import { Chess } from 'chess.js';

export const POPULAR_OPENING_MATCHERS = [
  { label: 'Italian Game', test: (name) => /\bitalian game\b/i.test(name) },
  { label: 'Ruy Lopez', test: (name) => /\bruy lopez\b/i.test(name) },
  { label: 'Sicilian', test: (name) => /\bsicilian\b/i.test(name) },
  { label: 'French', test: (name) => /\bfrench\b/i.test(name) },
  { label: 'Caro-Kann', test: (name) => /\bcaro[-\s]?kann\b/i.test(name) },
  { label: "Queen's Gambit", test: (name) => /\bqueen'?s gambit\b/i.test(name) },
  { label: 'London System', test: (name) => /\blondon\b/i.test(name) },
  { label: "King's Indian", test: (name) => /\bking'?s indian\b/i.test(name) },
];

export function getPopularRank(familyName = '') {
  const name = String(familyName);
  const idx = POPULAR_OPENING_MATCHERS.findIndex((m) => m.test(name));
  return idx === -1 ? POPULAR_OPENING_MATCHERS.length : idx;
}

export function isPopularOpening(familyName = '') {
  return getPopularRank(familyName) < POPULAR_OPENING_MATCHERS.length;
}

export function sortFamiliesPopularFirst(families = []) {
  return [...families].sort((a, b) => {
    const ra = getPopularRank(a.family);
    const rb = getPopularRank(b.family);
    if (ra !== rb) return ra - rb;
    return String(a.family).localeCompare(String(b.family));
  });
}

export function checkPracticeMove({
  fen,
  from,
  to,
  promotion = 'q',
  ucis = [],
  ply = 0,
}) {
  const expectedUci = ucis[ply];
  if (!expectedUci) {
    return { valid: false, correct: false, done: true, message: 'Well done' };
  }

  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return { valid: false, correct: false, done: false, message: 'Invalid position' };
  }

  let move;
  try {
    move = chess.move({ from, to, promotion: promotion || 'q' });
  } catch {
    return { valid: false, correct: false, done: false, message: 'Illegal move' };
  }
  if (!move) {
    return { valid: false, correct: false, done: false, message: 'Illegal move' };
  }

  const playedUci = `${move.from}${move.to}${move.promotion || ''}`.toLowerCase();
  const exp = expectedUci.toLowerCase();
  const matches =
    playedUci === exp ||
    (playedUci.slice(0, 4) === exp.slice(0, 4) && (!exp[4] || move.promotion === exp[4]));

  if (!matches) {
    return {
      valid: true,
      correct: false,
      done: false,
      message: 'Try again',
    };
  }

  const nextPly = ply + 1;
  const done = nextPly >= ucis.length;
  return {
    valid: true,
    correct: true,
    done,
    nextPly,
    fen: chess.fen(),
    move,
    message: done ? 'Well done' : 'Correct! Keep going.',
  };
}

const PIECE_NAMES = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

const CENTRE_SQUARES = new Set(['d4', 'e4', 'd5', 'e5']);
const EXTENDED_CENTRE_PAWN_SQUARES = new Set([
  'c4', 'f4', 'c5', 'f5',
  'c3', 'd3', 'e3',
  'c6', 'd6', 'e6',
]);
const FIANCHETTO_PAWN_SQUARES = new Set(['b3', 'g3', 'b6', 'g6']);
const CENTRAL_FILES = new Set(['c', 'd', 'e', 'f']);

function minorPieceAttacksCentre(piece, to) {
  const file = to.charCodeAt(0) - 97;
  const rank = Number(to[1]) - 1;
  for (const sq of CENTRE_SQUARES) {
    const tf = sq.charCodeAt(0) - 97;
    const tr = Number(sq[1]) - 1;
    const df = Math.abs(tf - file);
    const dr = Math.abs(tr - rank);
    if (piece === 'n' && ((df === 1 && dr === 2) || (df === 2 && dr === 1))) {
      return true;
    }
    if (piece === 'b' && df === dr && df > 0) {
      return true;
    }
  }
  return false;
}

function getMoveReason(move, afterChess) {
  if (afterChess.isCheckmate()) {
    return 'Checkmate: this ends the game.';
  }
  if (afterChess.isCheck()) {
    return "Check: puts the opponent's king under attack.";
  }
  if (move.flags.includes('k') || move.flags.includes('q')) {
    return 'King safety: tucks the king away and brings the rook into play.';
  }
  if (move.promotion) {
    return `Promotion: upgrades your pawn into a ${PIECE_NAMES[move.promotion] || 'piece'}.`;
  }
  if (move.captured) {
    const capName = PIECE_NAMES[move.captured] || 'piece';
    return `Capture: takes the opponent's ${capName} on ${move.to}.`;
  }

  const backRank = move.color === 'w' ? '1' : '8';
  const pieceName = PIECE_NAMES[move.piece] || 'piece';

  if (move.piece === 'p') {
    if (CENTRE_SQUARES.has(move.to)) {
      return 'Centre: claims space in the middle of the board.';
    }
    if (EXTENDED_CENTRE_PAWN_SQUARES.has(move.to)) {
      return 'Centre: supports the middle and opens lines for your pieces.';
    }
    if (FIANCHETTO_PAWN_SQUARES.has(move.to)) {
      return 'Development: prepares to place a bishop on the long diagonal.';
    }
    if (['a', 'b', 'g', 'h'].includes(move.to[0])) {
      return 'Space: advances a flank pawn.';
    }
    return '';
  }

  if (move.piece === 'n' || move.piece === 'b') {
    if (move.from[1] === backRank && move.to[1] !== backRank) {
      if (minorPieceAttacksCentre(move.piece, move.to)) {
        return `Development & centre: brings the ${pieceName} out and eyes the centre.`;
      }
      return `Development: brings the ${pieceName} off the back rank.`;
    }
    if (minorPieceAttacksCentre(move.piece, move.to)) {
      return `Centre: improves the ${pieceName} toward the middle.`;
    }
    return '';
  }

  if (move.piece === 'q' && move.from[1] === backRank && move.to[1] !== backRank) {
    return 'Development: activates the queen off the back rank.';
  }

  if (move.piece === 'r' && CENTRAL_FILES.has(move.to[0]) && !CENTRAL_FILES.has(move.from[0])) {
    return 'Activity: moves the rook toward a central file.';
  }

  if (move.piece === 'k') {
    return 'King safety: moves the king to another square.';
  }

  return '';
}

export function describeOpeningMove(fenBefore, uci, { perspective = 'player' } = {}) {
  if (!fenBefore || !uci || uci.length < 4) return null;
  let chess;
  try {
    chess = new Chess(fenBefore);
  } catch {
    return null;
  }

  let move;
  try {
    move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci.slice(4) || undefined,
    });
  } catch {
    return null;
  }
  if (!move) return null;

  const sideLabel = move.color === 'w' ? 'White' : 'Black';
  const pieceName = PIECE_NAMES[move.piece] || 'piece';
  const capturedName = move.captured ? (PIECE_NAMES[move.captured] || 'piece') : null;
  const reason = getMoveReason(move, chess);

  let instruction;
  if (perspective === 'opponent') {
    if (move.flags.includes('k')) {
      instruction = `${sideLabel} castled kingside (${move.from} to ${move.to}).`;
    } else if (move.flags.includes('q')) {
      instruction = `${sideLabel} castled queenside (${move.from} to ${move.to}).`;
    } else if (capturedName) {
      instruction = `${sideLabel} took your ${capturedName} on ${move.to} with their ${pieceName} from ${move.from}.`;
    } else {
      instruction = `${sideLabel} moved their ${pieceName} from ${move.from} to ${move.to}.`;
    }
  } else if (move.flags.includes('k')) {
    instruction = `Castle kingside (king from ${move.from} to ${move.to})`;
  } else if (move.flags.includes('q')) {
    instruction = `Castle queenside (king from ${move.from} to ${move.to})`;
  } else if (capturedName) {
    instruction = `Take the ${capturedName} on ${move.to} with your ${pieceName} from ${move.from}`;
  } else {
    instruction = `Move your ${pieceName} from ${move.from} to ${move.to}`;
  }

  return {
    san: move.san,
    uci,
    from: move.from,
    to: move.to,
    side: sideLabel,
    piece: pieceName,
    instruction,
    reason,
  };
}

export function parseOpeningUcis(opening) {
  if (!opening?.uci) return [];
  return String(opening.uci).split(/\s+/).filter(Boolean);
}

export function findDivergencePly(prevUcis = [], nextUcis = []) {
  if (!Array.isArray(prevUcis) || prevUcis.length === 0) return 0;
  const max = Math.min(prevUcis.length, nextUcis.length);
  for (let i = 0; i < max; i += 1) {
    if (prevUcis[i] !== nextUcis[i]) return i;
  }
  return max < nextUcis.length ? max : 0;
}

export function computeVariationStartState(prevUcis = [], nextUcis = [], side = 'w') {
  if (!Array.isArray(nextUcis) || nextUcis.length === 0) {
    return { startPly: 0, skippedCount: 0, isOpponentFirst: false };
  }
  const startPly = findDivergencePly(prevUcis, nextUcis);
  const turnAtStart = startPly % 2 === 0 ? 'w' : 'b';
  return {
    startPly,
    skippedCount: startPly,
    isOpponentFirst: turnAtStart !== side,
  };
}

export function buildOpeningCourseKey(family, side = 'w') {
  return `chessdb:opening-course:${String(family || '').trim().toLowerCase()}:${side}`;
}

export function loadCourseProgress(family, side = 'w') {
  if (typeof localStorage === 'undefined' || !family) return null;
  try {
    const raw = localStorage.getItem(buildOpeningCourseKey(family, side));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.courseIdx !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCourseProgress(family, side = 'w', data) {
  if (typeof localStorage === 'undefined' || !family) return;
  try {
    localStorage.setItem(
      buildOpeningCourseKey(family, side),
      JSON.stringify({
        courseIdx: data.courseIdx,
        completedCount: data.completedCount ?? data.courseIdx,
        completed: Boolean(data.completed),
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function clearCourseProgress(family, side = 'w') {
  if (typeof localStorage === 'undefined' || !family) return;
  try {
    localStorage.removeItem(buildOpeningCourseKey(family, side));
  } catch {
    // ignore storage errors
  }
}
