import { describe, expect, it } from 'vitest';
import { KingOfTheHillRules } from '../src/utils/kingOfTheHillRules.js';

describe('King of the Hill rules', () => {
  it('recognises a black king reaching e5', () => {
    const rules = new KingOfTheHillRules('8/8/8/5k2/8/8/8/K7 b - - 0 1');
    rules.move({ from: 'f5', to: 'e5' });
    expect(rules.variantWinner()).toBe('b');
    expect(() => rules.move({ from: 'a1', to: 'a2' })).toThrow();
  });

  it('rejects a king entering an attacked centre square', () => {
    const rules = new KingOfTheHillRules('7k/8/8/8/3r4/8/4K3/8 w - - 0 1');
    expect(() => rules.move({ from: 'e2', to: 'e3' })).not.toThrow();
    const other = new KingOfTheHillRules('7k/8/8/8/3r4/8/4K3/8 w - - 0 1');
    expect(() => other.move({ from: 'e2', to: 'd3' })).toThrow();
  });

  it('restores castling from SAN with normal king destination squares', () => {
    const rules = new KingOfTheHillRules('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(rules.move('O-O')).toMatchObject({ from: 'e1', to: 'g1', san: 'O-O' });
    expect(rules.move('O-O-O')).toMatchObject({ from: 'e8', to: 'c8', san: 'O-O-O' });
  });
});
