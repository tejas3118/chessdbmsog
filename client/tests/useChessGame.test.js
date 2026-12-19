import { describe, expect, it } from 'vitest';
import { createChessController } from '../src/hooks/useChessGame.js';

describe('useChessGame / createChessController chess rules', () => {
  it("detects Fool's Mate as checkmate (0-1)", () => {
    const ctrl = createChessController();
    expect(ctrl.makeMove('f2', 'f3').ok).toBe(true);
    expect(ctrl.makeMove('e7', 'e5').ok).toBe(true);
    expect(ctrl.makeMove('g2', 'g4').ok).toBe(true);
    const mate = ctrl.makeMove('d8', 'h4');
    expect(mate.ok).toBe(true);
    expect(mate.snapshot.isCheck).toBe(true);
    expect(mate.snapshot.gameOver).toEqual({
      result: '0-1',
      reason: 'checkmate',
    });
  });

  it('detects stalemate from a known stalemate FEN', () => {
    const stalemateBoard = createChessController('7k/5K2/6Q1/8/8/8/8/8 b - - 0 1');
    expect(stalemateBoard.getSnapshot().gameOver).toEqual({
      result: '1/2-1/2',
      reason: 'stalemate',
    });
  });

  it('supports en passant capture', () => {
    const ctrl = createChessController();
    expect(ctrl.makeMove('e2', 'e4').ok).toBe(true);
    expect(ctrl.makeMove('a7', 'a6').ok).toBe(true);
    expect(ctrl.makeMove('e4', 'e5').ok).toBe(true);
    expect(ctrl.makeMove('d7', 'd5').ok).toBe(true);
    const ep = ctrl.makeMove('e5', 'd6');
    expect(ep.ok).toBe(true);
    expect(ep.move.san).toBe('exd6');
    expect(ep.snapshot.capturedByWhite).toEqual(['p']);
  });

  it('supports both kingside and queenside castling', () => {
    const ctrl = createChessController('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const wk = ctrl.makeMove('e1', 'g1');
    expect(wk.ok).toBe(true);
    expect(wk.move.san).toBe('O-O');

    const bq = ctrl.makeMove('e8', 'c8');
    expect(bq.ok).toBe(true);
    expect(bq.move.san).toBe('O-O-O');
  });

  it('detects promotion moves and promotes to chosen piece', () => {
    const ctrl = createChessController('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
    expect(ctrl.isPromotionMove('a7', 'a8')).toBe(true);
    const res = ctrl.makeMove('a7', 'a8', 'n');
    expect(res.ok).toBe(true);
    expect(res.move.promotion).toBe('n');
    expect(res.move.san).toBe('a8=N');
  });

  it('detects threefold repetition', () => {
    const ctrl = createChessController();
    for (let i = 0; i < 2; i++) {
      ctrl.makeMove('g1', 'f3');
      ctrl.makeMove('g8', 'f6');
      ctrl.makeMove('f3', 'g1');
      ctrl.makeMove('f6', 'g8');
    }
    const snap = ctrl.getSnapshot();
    expect(snap.gameOver).toEqual({
      result: '1/2-1/2',
      reason: 'threefold_repetition',
    });
  });

  it('detects insufficient material', () => {
    const ctrl = createChessController('4k3/8/8/8/8/8/8/4K2B b - - 0 1');
    expect(ctrl.getSnapshot().gameOver).toEqual({
      result: '1/2-1/2',
      reason: 'insufficient_material',
    });
  });

  it('allows opening knight moves 1. Nf3 Nf6 2. Nc3 without promotion', () => {
    const ctrl = createChessController();
    expect(ctrl.isPromotionMove('g1', 'f3')).toBe(false);
    const m1 = ctrl.makeMove('g1', 'f3', undefined);
    expect(m1.ok).toBe(true);
    expect(m1.move.san).toBe('Nf3');
    expect(m1.move.promotion).toBeUndefined();

    expect(ctrl.isPromotionMove('g8', 'f6')).toBe(false);
    const m2 = ctrl.makeMove('g8', 'f6', undefined);
    expect(m2.ok).toBe(true);
    expect(m2.move.san).toBe('Nf6');

    const m3 = ctrl.makeMove('b1', 'c3', undefined);
    expect(m3.ok).toBe(true);
    expect(m3.move.san).toBe('Nc3');
  });
});
