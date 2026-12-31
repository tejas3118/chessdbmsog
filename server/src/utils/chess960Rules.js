import { randomInt } from 'node:crypto';
import { Chess, normalizeMove } from 'chessops/chess';
import { parseSan } from 'chessops/san';
import { makeSquare, parseUci } from 'chessops/util';
import { KingOfTheHillRules } from './kingOfTheHillRules.js';

// The four choices (two bishops, queen, knight pair) give 4 × 4 × 6 × 10 positions.
export function chess960Fen(index) {
  if (!Number.isInteger(index) || index < 0 || index >= 960) throw new RangeError('Invalid position index');
  const rank = Array(8).fill('');
  rank[(index % 4) * 2] = 'B'; index = Math.floor(index / 4);
  rank[(index % 4) * 2 + 1] = 'B'; index = Math.floor(index / 4);
  const empty = () => rank.map((p, i) => p ? -1 : i).filter(i => i !== -1);
  rank[empty()[index % 6]] = 'Q'; index = Math.floor(index / 6);
  const slots = empty();
  let pair = 0;
  for (let a = 0; a < 4; a++) {
    for (let b = a + 1; b < 5; b++) {
      if (pair++ === index) { rank[slots[a]] = 'N'; rank[slots[b]] = 'N'; }
    }
  }
  const rest = empty();
  rank[rest[0]] = 'R'; rank[rest[1]] = 'K'; rank[rest[2]] = 'R';
  const white = rank.join('');
  return `${white.toLowerCase()}/pppppppp/8/8/8/8/PPPPPPPP/${white} w KQkq - 0 1`;
}

export class Chess960Rules extends KingOfTheHillRules {
  constructor(fen) {
    super(fen || chess960Fen(randomInt(960)), Chess);
    this.initialFen = this.fen();
  }

  move(input) {
    const move = typeof input === 'string'
      ? parseSan(this.position, input)
      : parseUci(input.from + input.to + (input.promotion || ''));
    if (!move) throw new Error('Illegal move');
    const normalized = normalizeMove(this.position, move);
    const target = this.position.board.get(move.to);
    if (target?.color === this.position.turn &&
        (target.role !== 'rook' || normalized.to !== move.to)) throw new Error('Illegal move');
    const promotion = normalized.promotion && ({ queen: 'q', rook: 'r', bishop: 'b', knight: 'n' })[normalized.promotion];
    const result = super.move({
      from: makeSquare(normalized.from), to: makeSquare(normalized.to), ...(promotion ? { promotion } : {}),
    });
    // Store king-to-rook UCI for castling, including when the king already occupies c/g.
    result.to = makeSquare(normalized.to);
    this.moves.at(-1).to = result.to;
    return result;
  }

  isInsufficientMaterial() { return this.position.isInsufficientMaterial(); }

  pgn() {
    return `[Variant "Chess960"]\n[SetUp "1"]\n[FEN "${this.initialFen}"]\n\n${super.pgn()}`;
  }
}
