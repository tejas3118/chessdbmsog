import { describe, expect, it } from 'vitest';
import {
  BOARD_ANIMATION_MS,
  detectBoardEffects,
  getBoardAnimationDuration,
  parseFenPlacement,
  squareToPercent,
} from '../src/utils/boardAnimations.js';

describe('boardAnimations helpers', () => {
  it('parses starting FEN placement accurately', () => {
    const start = parseFenPlacement('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
    expect(start.e1).toBe('wK');
    expect(start.d8).toBe('bQ');
    expect(start.a2).toBe('wP');
    expect(start.h7).toBe('bP');
    expect(start.e4).toBeUndefined();
  });

  it('converts squares to percentages for white and black orientation', () => {
    expect(squareToPercent('a8', 'white')).toEqual({ left: 0, top: 0 });
    expect(squareToPercent('h1', 'white')).toEqual({ left: 87.5, top: 87.5 });
    expect(squareToPercent('a8', 'black')).toEqual({ left: 87.5, top: 87.5 });
    expect(squareToPercent('h1', 'black')).toEqual({ left: 0, top: 0 });
  });

  it('returns no effects for quiet moves and castling', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    expect(detectBoardEffects(start, afterE4)).toEqual({ captured: null, promotion: null });

    const beforeCastle = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';
    const afterCastle = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4';
    expect(detectBoardEffects(beforeCastle, afterCastle)).toEqual({ captured: null, promotion: null });
  });

  it('detects regular captures with the captured piece and square', () => {
    const before = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    const after = 'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    expect(detectBoardEffects(before, after)).toEqual({
      captured: { square: 'd5', piece: 'bP' },
      promotion: null,
    });
  });

  it('detects en passant captures on the victim pawn square', () => {
    const before = 'rnbqkbnr/ppp1pppp/8/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 2';
    const after = 'rnbqkbnr/ppp1pppp/3P4/8/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2';
    expect(detectBoardEffects(before, after)).toEqual({
      captured: { square: 'd5', piece: 'bP' },
      promotion: null,
    });
  });

  it('detects quiet promotion and capture-promotion', () => {
    const beforeQuiet = '8/4P3/8/8/8/8/6k1/4K3 w - - 0 1';
    const afterQuiet = '4Q3/8/8/8/8/8/6k1/4K3 b - - 0 1';
    expect(detectBoardEffects(beforeQuiet, afterQuiet)).toEqual({
      captured: null,
      promotion: { square: 'e8', piece: 'wQ' },
    });

    const beforeCap = '3r4/4P3/8/8/8/8/6k1/4K3 w - - 0 1';
    const afterCap = '3N4/8/8/8/8/8/6k1/4K3 b - - 0 1';
    expect(detectBoardEffects(beforeCap, afterCap)).toEqual({
      captured: { square: 'd8', piece: 'bR' },
      promotion: { square: 'd8', piece: 'wN' },
    });
  });

  it('ignores resets or jumps affecting more than 4 squares', () => {
    const start = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    const endgame = '8/8/8/8/8/8/6k1/4K3 w - - 0 1';
    expect(detectBoardEffects(start, endgame)).toEqual({ captured: null, promotion: null });
  });

  it('respects animation duration preference bounds', () => {
    expect(BOARD_ANIMATION_MS).toBeGreaterThanOrEqual(150);
    expect(BOARD_ANIMATION_MS).toBeLessThanOrEqual(300);
    expect(getBoardAnimationDuration({ animations_enabled: false })).toBe(0);
    expect(getBoardAnimationDuration({})).toBe(BOARD_ANIMATION_MS);
  });
});
