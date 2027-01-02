import { describe, expect, it } from 'vitest';
import {
  winPercent,
  moveAccuracy,
  classify,
  summarise,
  isPieceSacrifice,
  getPlayerCounts,
} from '../src/utils/review.js';

describe('game review', () => {
  it('maps scores and accuracy from the mover perspective', () => {
    expect(winPercent({ cp: 0 })).toBe(50);
    expect(winPercent({ mate: -3 })).toBe(0);
    expect(moveAccuracy(50, 50)).toBeCloseTo(100, 3);
    expect(moveAccuracy(95, 20)).toBeLessThan(1);
    const result = summarise([{ cp: 0 }, { cp: 0 }, { cp: 1000 }], [{ ply: 1 }, { ply: 2 }]);
    expect(result.classifications[0].classification).toBe('excellent');
    expect(result.classifications[1].classification).toBe('blunder');
    expect(result.black_accuracy).toBeLessThan(result.white_accuracy);
  });

  it('applies loss thresholds and best move matching', () => {
    expect([0, 3, 6, 12, 20, 30].map((n) => classify(n))).toEqual([
      'excellent',
      'good',
      'inaccuracy',
      'mistake',
      'miss',
      'blunder',
    ]);
    expect(classify(0, true)).toBe('best');
    expect(() => summarise([], [])).toThrow();
  });

  it('classifies sound piece sacrifices as brilliant and rejects unsound or losing ones', () => {
    // Sound piece sacrifice (best or near-best)
    expect(
      classify(0, true, { isSacrifice: true, winBefore: 55, winAfter: 65 })
    ).toBe('brilliant');
    expect(
      classify(1.2, false, { isSacrifice: true, winBefore: 50, winAfter: 52 })
    ).toBe('brilliant');

    // Unsound sacrifice (mistake / blunder) must not be brilliant
    expect(
      classify(15, false, { isSacrifice: true, winBefore: 60, winAfter: 45 })
    ).toBe('mistake');
    expect(
      classify(35, false, { isSacrifice: true, winBefore: 60, winAfter: 25 })
    ).toBe('blunder');

    // Losing position after sacrifice must not be brilliant
    expect(
      classify(0, true, { isSacrifice: true, winBefore: 15, winAfter: 15 })
    ).toBe('best');
    expect(
      classify(1, false, { isSacrifice: true, winBefore: 40, winAfter: 39 })
    ).toBe('excellent');
  });

  it('detects real piece sacrifices on the board via isPieceSacrifice', () => {
    // Classic undefended bishop sacrifice (Bxh7+ Kxh7)
    const greekGiftFen = 'rnbq1rk1/ppp2ppp/4pn2/3p4/1b1P4/2NBPN2/PPP2PPP/R1BQK2R w KQ - 0 1';
    expect(isPieceSacrifice(greekGiftFen, 'Bxh7+')).toBe(true);

    // Simple pawn push is not a piece sacrifice
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(isPieceSacrifice(startFen, 'e4')).toBe(false);

    // Equal queen trade is not a piece sacrifice
    const queenTradeFen = '4k3/8/8/3q4/3Q4/8/8/4K3 w - - 0 1';
    expect(isPieceSacrifice(queenTradeFen, 'Qxd5')).toBe(false);

    // Hanging bishop captured by pawn (Bd3 -> e4? no, Bb5 attacked by c6? let's use direct capture by pawn)
    const bishopToPawnFen = '4k3/4p3/3p4/8/4B3/8/8/4K3 w - - 0 1';
    expect(isPieceSacrifice(bishopToPawnFen, 'Bc6+')).toBe(false);
    expect(isPieceSacrifice('4k3/4p3/8/3p4/8/4B3/8/4K3 w - - 0 1', 'Be3')).toBe(false);
    expect(isPieceSacrifice('4k3/2p5/8/8/3B4/8/8/4K3 w - - 0 1', 'Bb6')).toBe(true);
  });

  it('classifies the only move keeping advantage as great', () => {
    // Best move with big gap over second-best move
    expect(
      classify(0, true, { pvGap: 20, winBefore: 60, winAfter: 60, legalMovesCount: 15 })
    ).toBe('great');
    expect(
      classify(0, true, { isOnlyMove: true, winBefore: 50, winAfter: 50, legalMovesCount: 10 })
    ).toBe('great');

    // Forced single legal move must not be great
    expect(
      classify(0, true, { pvGap: 40, winBefore: 60, winAfter: 60, legalMovesCount: 1 })
    ).toBe('best');

    // Small gap or non-best move must not be great
    expect(
      classify(0, true, { pvGap: 8, winBefore: 60, winAfter: 60, legalMovesCount: 15 })
    ).toBe('best');
    expect(
      classify(0, false, { pvGap: 25, winBefore: 60, winAfter: 60, legalMovesCount: 15 })
    ).toBe('excellent');
  });

  it('integrates brilliant and great rules in summarise and extracts player counts', () => {
    const startFen = 'rnbq1rk1/ppp2ppp/4pn2/3p4/1b1P4/2NBPN2/PPP2PPP/R1BQK2R w KQ - 0 1';
    const result = summarise(
      [
        { cp: 150, mate: null, bestmove: 'd3h7' },
        { cp: 160, mate: null, bestmove: 'g8h7' },
        { cp: 160, mate: null, bestmove: 'e1g1' },
      ],
      [
        { ply: 1, san: 'Bxh7+', uci: 'd3h7' },
        { ply: 2, san: 'Kxh7', uci: 'g8h7' },
      ],
      'w',
      startFen,
      [
        { cp: -50, mate: null }, // huge pv gap, but Bxh7+ is brilliant (sacrifice takes precedence)
        { cp: 450, mate: null }, // Kxh7 is the only move keeping equality (huge gap vs alternatives)
      ]
    );

    expect(result.classifications[0].classification).toBe('brilliant');
    const whiteCounts = getPlayerCounts(result, [], 'w', 'w');
    expect(whiteCounts.brilliant).toBe(1);
    expect(whiteCounts.blunder).toBe(0);

    // Fallback when review has no precomputed counts object (e.g., loaded from DB)
    const fromDb = { classifications: result.classifications };
    const whiteFromDb = getPlayerCounts(fromDb, [], 'w', 'w');
    expect(whiteFromDb.brilliant).toBe(1);
    expect(whiteFromDb.great).toBe(0);
  });
});
