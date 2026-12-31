import { describe, expect, it } from 'vitest';
import { chess960View } from '../src/chess/chess960View.js';

describe('Chess960 board replay', () => {
  const fen = 'r3k2r/8/8/8/8/8/8/R2K3R w KQkq - 0 1';
  const moves = [{ san: 'O-O', uci: 'd1h1' }, { san: 'O-O-O', uci: 'e8a8' }];
  it('offers castling onto the rook and replays both sides', () => {
    const start = chess960View(fen, moves, 0);
    expect(start.targets('d1').map(t => t.square)).toContain('h1');
    expect(start.targets('d1').map(t => t.square)).toContain('a1');
    const end = chess960View(fen, moves, 2);
    expect(end.fen.split('/')[0]).toBe('2kr3r');
    expect(end.fen.split('/').at(-1).split(' ')[0]).toBe('R4RK1');
  });
  it('replays castling when the king stays on its square', () => {
    const view = chess960View('r5kr/8/8/8/8/8/8/R5KR w KQkq - 0 1', [{ san: 'O-O', uci: 'g1h1' }], 1);
    expect(view.fen.split('/').at(-1).split(' ')[0]).toBe('R4RK1');
  });
});
