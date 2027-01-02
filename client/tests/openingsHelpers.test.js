import { describe, expect, it } from 'vitest';
import {
  buildOpeningCourseKey,
  checkPracticeMove,
  computeVariationStartState,
  describeOpeningMove,
  findDivergencePly,
  isPopularOpening,
  sortFamiliesPopularFirst,
} from '../src/utils/openingsHelpers.js';

describe('openingsHelpers', () => {
  it('orders the 8 popular openings first in the expected priority', () => {
    const input = [
      { family: 'Alekhine Defense' },
      { family: "King's Indian Defense" },
      { family: 'London System' },
      { family: "Queen's Gambit Declined" },
      { family: 'Caro-Kann Defense' },
      { family: 'French Defense' },
      { family: 'Sicilian Defense' },
      { family: 'Ruy Lopez' },
      { family: 'Italian Game' },
    ];
    const sorted = sortFamiliesPopularFirst(input).map((f) => f.family);
    expect(sorted).toEqual([
      'Italian Game',
      'Ruy Lopez',
      'Sicilian Defense',
      'French Defense',
      'Caro-Kann Defense',
      "Queen's Gambit Declined",
      'London System',
      "King's Indian Defense",
      'Alekhine Defense',
    ]);
    expect(isPopularOpening('Italian Game')).toBe(true);
    expect(isPopularOpening('Alekhine Defense')).toBe(false);
  });

  it('validates practice moves with Try again and Well done', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const line = ['e2e4', 'e7e5', 'g1f3'];

    const wrong = checkPracticeMove({
      fen: startFen,
      from: 'd2',
      to: 'd4',
      ucis: line,
      ply: 0,
    });
    expect(wrong.valid).toBe(true);
    expect(wrong.correct).toBe(false);
    expect(wrong.message).toBe('Try again');

    const step1 = checkPracticeMove({
      fen: startFen,
      from: 'e2',
      to: 'e4',
      ucis: line,
      ply: 0,
    });
    expect(step1.valid).toBe(true);
    expect(step1.correct).toBe(true);
    expect(step1.done).toBe(false);
    expect(step1.nextPly).toBe(1);

    const step2Fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    const finalStep = checkPracticeMove({
      fen: step2Fen,
      from: 'g1',
      to: 'f3',
      ucis: line,
      ply: 2,
    });
    expect(finalStep.valid).toBe(true);
    expect(finalStep.correct).toBe(true);
    expect(finalStep.done).toBe(true);
    expect(finalStep.message).toBe('Well done');
  });

  it('describes opening moves in simple words with position-verified reasons', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const e4 = describeOpeningMove(startFen, 'e2e4');
    expect(e4.instruction).toBe('Move your pawn from e2 to e4');
    expect(e4.reason).toMatch(/centre/i);

    const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const oppE5 = describeOpeningMove(afterE4, 'e7e5', { perspective: 'opponent' });
    expect(oppE5.instruction).toBe('Black moved their pawn from e7 to e5.');
    expect(oppE5.reason).toMatch(/centre/i);

    const afterE5 = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    const nf3 = describeOpeningMove(afterE5, 'g1f3');
    expect(nf3.instruction).toBe('Move your knight from g1 to f3');
    expect(nf3.reason).toMatch(/development/i);
    expect(nf3.reason).toMatch(/centre/i);

    const castleFen = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const castle = describeOpeningMove(castleFen, 'e1g1');
    expect(castle.instruction).toBe('Castle kingside (king from e1 to g1)');
    expect(castle.reason).toMatch(/king safety/i);
  });

  it('finds where consecutive variations diverge so learned moves are skipped', () => {
    const v1 = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'];
    const v2 = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'];
    const v3 = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'];

    expect(findDivergencePly([], v1)).toBe(0);
    expect(findDivergencePly(v1, v2)).toBe(5);
    expect(findDivergencePly(v2, v3)).toBe(4);

    // When playing White, divergence at ply 5 (Black's turn) flags isOpponentFirst
    expect(computeVariationStartState(v1, v2, 'w')).toEqual({
      startPly: 5,
      skippedCount: 5,
      isOpponentFirst: true,
    });
    // When playing White, divergence at ply 4 (White's turn) starts right on White's move
    expect(computeVariationStartState(v2, v3, 'w')).toEqual({
      startPly: 4,
      skippedCount: 4,
      isOpponentFirst: false,
    });
    expect(buildOpeningCourseKey('Italian Game', 'w')).toBe('chessdb:opening-course:italian game:w');
  });
});
