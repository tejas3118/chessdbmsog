import { describe, it, expect } from 'vitest';
import { isPromotionMove, validatePremove } from '../src/utils/gameplayPrefs.js';

describe('gameplayPrefs', () => {
  it('detects pawn promotion moves for white and black', () => {
    const whitePromoFen = '8/4P3/8/8/8/8/8/4K2k w - - 0 1';
    expect(isPromotionMove(whitePromoFen, 'e7', 'e8')).toBe(true);
    expect(isPromotionMove(whitePromoFen, 'e1', 'e2')).toBe(false);

    const blackPromoFen = '4k2K/8/8/8/8/8/3p4/8 b - - 0 1';
    expect(isPromotionMove(blackPromoFen, 'd2', 'd1')).toBe(true);
    expect(isPromotionMove(blackPromoFen, 'e8', 'd8')).toBe(false);
  });

  it('validates a queued premove when it becomes the player turn and rejects illegal ones', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    // Legal premove for black
    expect(validatePremove(startFen, { from: 'e7', to: 'e5' })).toEqual({
      from: 'e7',
      to: 'e5',
      promotion: undefined,
    });
    // Illegal premove for black (e.g. square blocked or invalid)
    expect(validatePremove(startFen, { from: 'e7', to: 'e4' })).toBeNull();
  });
});
