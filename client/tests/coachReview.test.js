import { describe, expect, it } from 'vitest';
import { reviewCoachMove } from '../src/utils/coachReview.js';

describe('reviewCoachMove', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const afterE4Fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

  it('recognizes White best move using engine scoreCp (White perspective)', () => {
    const res = reviewCoachMove({
      fenBefore: startFen,
      move: { ply: 1, san: 'e4', uci: 'e2e4' },
      beforeLine: { scoreCp: 35, mate: null, pv: ['e2e4'] },
      afterLine: { scoreCp: 35, mate: null, pv: ['e7e5'] },
      bestUci: 'e2e4',
    });
    expect(res.sideLabel).toBe('White');
    expect(res.verdict).toBe('best');
    expect(res.betterSan).toBeNull();
    expect(res.text).toMatch(/best move/i);
  });

  it('evaluates Black moves properly and suggests better SAN on blunder', () => {
    // Black is slightly worse (-40 cp from White's perspective => Black +40 cp), then blunders to +600 cp for White
    const res = reviewCoachMove({
      fenBefore: afterE4Fen,
      move: { ply: 2, san: 'f6', uci: 'f7f6' },
      beforeLine: { scoreCp: 25, mate: null, pv: ['e7e5'] },
      afterLine: { scoreCp: 625, mate: null, pv: ['d2d4'] },
      bestUci: 'e7e5',
    });
    expect(res.side).toBe('b');
    expect(res.sideLabel).toBe('Black');
    expect(res.verdict).toBe('blunder');
    expect(res.betterSan).toBe('e5');
    expect(res.text).toMatch(/blunder/i);
    expect(res.text).toMatch(/e5/);
  });

  it('distinguishes inaccuracy and mistake for both sides', () => {
    const inacc = reviewCoachMove({
      fenBefore: startFen,
      move: { ply: 1, san: 'a3', uci: 'a2a3' },
      beforeLine: { scoreCp: 40, mate: null, pv: ['e2e4'] },
      afterLine: { scoreCp: -60, mate: null, pv: ['d7d5'] },
      bestUci: 'e2e4',
    });
    expect(inacc.verdict).toBe('inaccuracy');
    expect(inacc.betterSan).toBe('e4');

    const mistake = reviewCoachMove({
      fenBefore: startFen,
      move: { ply: 1, san: 'g4', uci: 'g2g4' },
      beforeLine: { scoreCp: 40, mate: null, pv: ['e2e4'] },
      afterLine: { scoreCp: -150, mate: null, pv: ['d7d5'] },
      bestUci: 'e2e4',
    });
    expect(mistake.verdict).toBe('mistake');
    expect(mistake.betterSan).toBe('e4');
  });
});
