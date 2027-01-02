import { describe, expect, it, vi } from 'vitest';
import {
  getIllegalMoveMessage,
  notifyIllegalMove,
  subscribeIllegalMove,
} from '../src/utils/illegalMove.js';
import { SOUND_EVENTS } from '../src/utils/chessSounds.js';

describe('illegalMove helper', () => {
  it('registers the illegal sound event', () => {
    expect(SOUND_EVENTS.some((e) => e.key === 'illegal')).toBe(true);
  });

  it('returns null when dropped on the same square or for legal moves', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(getIllegalMoveMessage({ fen: startFen, from: 'e2', to: 'e2' })).toBeNull();
    expect(getIllegalMoveMessage({ fen: startFen, from: 'e2', to: 'e4' })).toBeNull();
    expect(getIllegalMoveMessage({ fen: startFen, from: 'g1', to: 'f3' })).toBeNull();
  });

  it('returns "Illegal move" for normal invalid piece movement', () => {
    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(getIllegalMoveMessage({ fen: startFen, from: 'e2', to: 'e5' })).toBe('Illegal move');
    expect(getIllegalMoveMessage({ fen: startFen, from: 'a1', to: 'a4' })).toBe('Illegal move');
  });

  it('returns "Your king is in check" when move does not get out of check', () => {
    // White king e1 is in check by Black rook e8; pushing a2-a3 leaves king in check
    const inCheckFen = '4r2k/8/8/8/8/8/P7/4K3 w - - 0 1';
    expect(getIllegalMoveMessage({ fen: inCheckFen, from: 'a2', to: 'a3' })).toBe('Your king is in check');
    // Stepping king out of check to f1 is legal -> null
    expect(getIllegalMoveMessage({ fen: inCheckFen, from: 'e1', to: 'f1' })).toBeNull();
  });

  it('returns "That would leave your king in check" for pinned pieces and king moves into attack', () => {
    // White rook on e2 is pinned to Ke1 by Black rook on e8
    const pinnedFen = '4r2k/8/8/8/8/8/4R3/4K3 w - - 0 1';
    expect(getIllegalMoveMessage({ fen: pinnedFen, from: 'e2', to: 'd2' })).toBe(
      'That would leave your king in check'
    );
    // Moving along the pin file is legal -> null
    expect(getIllegalMoveMessage({ fen: pinnedFen, from: 'e2', to: 'e5' })).toBeNull();

    // White king on e1 moving to f1 which is attacked by Black rook on f8
    const kingAttackFen = '5r1k/8/8/8/8/8/8/4K3 w - - 0 1';
    expect(getIllegalMoveMessage({ fen: kingAttackFen, from: 'e1', to: 'f1' })).toBe(
      'That would leave your king in check'
    );
  });

  it('uses getLegalTargets and checkSquare for Chess960 variant legality', () => {
    const getTargets = (sq) => (sq === 'e1' ? [{ square: 'h1' }] : []);
    expect(
      getIllegalMoveMessage({
        fen: 'invalid-ignored-for-960',
        from: 'e1',
        to: 'h1',
        variant: 'chess960',
        getLegalTargets: getTargets,
      })
    ).toBeNull();
    expect(
      getIllegalMoveMessage({
        fen: 'invalid-ignored-for-960',
        from: 'e1',
        to: 'd1',
        variant: 'chess960',
        checkSquare: 'e1',
        getLegalTargets: getTargets,
      })
    ).toBe('Your king is in check');
    expect(
      getIllegalMoveMessage({
        fen: 'invalid-ignored-for-960',
        from: 'e1',
        to: 'd1',
        variant: 'chess960',
        checkSquare: null,
        getLegalTargets: getTargets,
      })
    ).toBe('Illegal move');
  });

  it('broadcasts illegal move notifications to subscribers', () => {
    const spy = vi.fn();
    const unsub = subscribeIllegalMove(spy);
    notifyIllegalMove('Your king is in check');
    expect(spy).toHaveBeenCalledWith('Your king is in check');
    unsub();
    notifyIllegalMove('Illegal move');
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
