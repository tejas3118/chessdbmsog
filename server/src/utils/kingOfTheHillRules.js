import { KingOfTheHill } from 'chessops/variant';
import { makeFen, parseFen } from 'chessops/fen';
import { makeSanAndPlay, parseSan } from 'chessops/san';
import { makeSquare, parseUci } from 'chessops/util';

// The adapter exposes the move and position operations used by the game service.
export class KingOfTheHillRules {
  constructor(fen, Position = KingOfTheHill) {
    this.position = fen
      ? Position.fromSetup(parseFen(fen).unwrap()).unwrap()
      : Position.default();
    this.moves = [];
    this.positions = [this.positionKey()];
  }

  positionKey() {
    return this.fen().split(' ').slice(0, 4).join(' ');
  }

  fen() { return makeFen({ ...this.position.toSetup(), remainingChecks: undefined }); }
  turn() { return this.position.turn === 'white' ? 'w' : 'b'; }
  history({ verbose = false } = {}) {
    return verbose ? this.moves.map(m => ({ ...m })) : this.moves.map(m => m.san);
  }
  move(input) {
    const move = typeof input === 'string'
      ? parseSan(this.position, input)
      : parseUci(input.from + input.to + (input.promotion || ''));
    if (!move || this.position.isVariantEnd() || !this.position.isLegal(move)) {
      throw new Error('Illegal move');
    }
    const from = makeSquare(move.from);
    // chessops can represent castling as a king move to the rook square.
    const piece = this.position.board.get(move.from);
    const target = this.position.board.get(move.to);
    const castle = piece?.role === 'king' && target?.role === 'rook' && target.color === piece.color;
    const to = castle
      ? (move.to > move.from ? (this.turn() === 'w' ? 'g1' : 'g8') : (this.turn() === 'w' ? 'c1' : 'c8'))
      : makeSquare(move.to);
    const promotion = move.promotion && ({ queen: 'q', rook: 'r', bishop: 'b', knight: 'n' })[move.promotion];
    const san = makeSanAndPlay(this.position, move);
    const entry = { from, to, ...(promotion ? { promotion } : {}), san };
    this.moves.push(entry);
    this.positions.push(this.positionKey());
    return { ...entry };
  }
  pgn() {
    return this.moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}. ` : '') + m.san).join(' ');
  }
  variantWinner() {
    const outcome = this.position.variantOutcome();
    return outcome?.winner === 'white' ? 'w' : outcome?.winner === 'black' ? 'b' : null;
  }
  isCheckmate() { return this.position.isCheckmate(); }
  isStalemate() { return this.position.isStalemate(); }
  isThreefoldRepetition() {
    const key = this.positions.at(-1);
    return this.positions.filter(p => p === key).length >= 3;
  }
  // A lone king can still reach the hill.
  isInsufficientMaterial() { return false; }
  isDraw() { return this.position.halfmoves >= 100 || this.isStalemate() || this.isThreefoldRepetition(); }
}
