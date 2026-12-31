import { Chess } from 'chessops/chess';
import { makeFen, parseFen } from 'chessops/fen';
import { parseSan } from 'chessops/san';
import { makeSquare, parseSquare, parseUci } from 'chessops/util';
import { computeCapturedAndMaterial } from '../hooks/useChessGame.js';

const roles = { pawn: 'p', knight: 'n', bishop: 'b', rook: 'r', queen: 'q', king: 'k' };

// Reconstruct from the server's starting position and moves, including king-to-rook castles.
export function chess960View(initialFen, moves, ply) {
  const position = Chess.fromSetup(parseFen(initialFen).unwrap()).unwrap();
  const history = [];
  let lastMove = null;
  for (const entry of moves.slice(0, ply)) {
    const move = parseUci(entry.uci) || parseSan(position, entry.san);
    if (!move || !position.isLegal(move)) break;
    const piece = position.board.get(move.from);
    const target = position.board.get(move.to);
    const capture = target && target.color !== piece?.color
      ? roles[target.role]
      : piece?.role === 'pawn' && move.from % 8 !== move.to % 8 ? 'p' : null;
    history.push({ color: position.turn === 'white' ? 'w' : 'b', captured: capture });
    lastMove = { from: makeSquare(move.from), to: makeSquare(move.to) };
    position.play(move);
  }
  const king = position.board.kingOf(position.turn);
  function targets(square) {
    const from = parseSquare(square);
    if (from === undefined) return [];
    const piece = position.board.get(from);
    return Array.from(position.dests(from), to => {
      const target = position.board.get(to);
      return {
        square: makeSquare(to),
        isCapture: Boolean(target && target.color !== position.turn) ||
          (piece?.role === 'pawn' && from % 8 !== to % 8),
        isPromotion: piece?.role === 'pawn' && (to < 8 || to >= 56),
      };
    });
  }
  return {
    fen: makeFen(position.toSetup()), turn: position.turn === 'white' ? 'w' : 'b',
    lastMove, checkSquare: position.isCheck() && king !== undefined ? makeSquare(king) : null,
    targets, ...computeCapturedAndMaterial(history),
  };
}
