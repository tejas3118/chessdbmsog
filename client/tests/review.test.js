import { describe, expect, it } from 'vitest';
import { winPercent, moveAccuracy, classify, summarise } from '../src/utils/review.js';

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
    expect([0, 3, 6, 12, 20, 30].map(n => classify(n))).toEqual(['excellent', 'good', 'inaccuracy', 'mistake', 'miss', 'blunder']);
    expect(classify(0, true)).toBe('best');
    expect(() => summarise([], [])).toThrow();
  });
});
