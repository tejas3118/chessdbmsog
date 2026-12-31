import { describe, expect, it } from 'vitest';
import { Chess960Rules, chess960Fen } from '../src/utils/chess960Rules.js';

describe('Chess960', () => {
  it('generates exactly 960 legal mirrored starting positions', () => {
    const positions = new Set();
    for (let i = 0; i < 960; i++) {
      const fen = chess960Fen(i);
      const rank = fen.split('/')[7].split(' ')[0];
      positions.add(fen);
      expect(fen.split('/')[0]).toBe(rank.toLowerCase());
      const bishops = [...rank].flatMap((p, file) => p === 'B' ? [file] : []);
      expect(bishops).toHaveLength(2);
      expect(bishops[0] % 2).not.toBe(bishops[1] % 2);
      expect(rank.indexOf('K')).toBeGreaterThan(rank.indexOf('R'));
      expect(rank.indexOf('K')).toBeLessThan(rank.lastIndexOf('R'));
      expect(() => new Chess960Rules(fen)).not.toThrow();
    }
    expect(positions.size).toBe(960);
  });

  it('castles on both sides using king-to-rook moves', () => {
    const rules = new Chess960Rules('r3k2r/8/8/8/8/8/8/R2K3R w KQkq - 0 1');
    expect(rules.move({ from: 'd1', to: 'h1' })).toMatchObject({ to: 'h1', san: 'O-O' });
    expect(rules.fen().split('/').at(-1).split(' ')[0]).toBe('R4RK1');
    expect(rules.move({ from: 'e8', to: 'a8' })).toMatchObject({ to: 'a8', san: 'O-O-O' });
    expect(rules.fen().split('/')[0]).toBe('2kr3r');
  });

  it('allows castling when the king already occupies its final square', () => {
    const rules = new Chess960Rules('r5kr/8/8/8/8/8/8/R5KR w KQkq - 0 1');
    rules.move({ from: 'g1', to: 'h1' });
    expect(rules.fen().split('/').at(-1).split(' ')[0]).toBe('R4RK1');
    const restored = new Chess960Rules('r5kr/8/8/8/8/8/8/R5KR w KQkq - 0 1');
    restored.move('O-O');
    expect(restored.history({ verbose: true })[0]).toMatchObject({ from: 'g1', to: 'h1' });
    expect(restored.fen()).toBe(rules.fen());
  });

  it('rejects castling through check and through occupied squares', () => {
    const attacked = new Chess960Rules('4kr2/8/8/8/8/8/8/R2K3R w KQ - 0 1');
    expect(() => attacked.move({ from: 'd1', to: 'h1' })).toThrow();
    const blocked = new Chess960Rules('4k3/8/8/8/8/8/8/R2K1B1R w KQ - 0 1');
    expect(() => blocked.move({ from: 'd1', to: 'h1' })).toThrow();
  });
});
