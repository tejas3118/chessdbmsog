import { describe, expect, it } from 'vitest';
import { classificationLabels, classificationStyle } from '../src/utils/reviewClassification.js';

describe('classificationStyle', () => {
  it('provides a symbol and colour for each supported classification', () => {
    expect(classificationStyle('best')).toEqual({ symbol: '★', color: '#438b35' });
    expect(classificationStyle('inaccuracy').symbol).toBe('?!');
    expect(classificationStyle('mistake').symbol).toBe('?');
    expect(classificationStyle('blunder').symbol).toBe('??');
    expect(classificationStyle('miss').symbol).toBe('×');
    expect(classificationStyle('excellent').symbol).toBe('!');
    expect(classificationStyle('good').symbol).toBe('✓');
    expect(classificationLabels).toHaveLength(11);
    for (const label of classificationLabels) {
      expect(classificationStyle(label).color).toMatch(/^#[0-9a-f]{6}$/i);
      expect(classificationStyle(label).symbol).toBeTruthy();
    }
  });
  it('omits badges for missing or unknown classifications', () => {
    expect(classificationStyle(null)).toBeNull();
    expect(classificationStyle('unknown')).toBeNull();
    expect(classificationStyle('toString')).toBeNull();
  });
});
