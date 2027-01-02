import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({ preferences: { coach_id: 1, coach_voice: false } }),
}));

vi.mock('../src/api/client.js', () => ({
  apiFetch: vi.fn().mockResolvedValue({ coaches: [] }),
}));

import { GameOverModal, getPrioritizedSummaryBadges } from '../src/components/chess/GameOverModal.jsx';

describe('GameOverModal', () => {
  it('shows Analyzing... and never shows 0 counts before analysis completes', () => {
    const html = renderToStaticMarkup(
      React.createElement(GameOverModal, {
        gameOver: { result: '1-0', reason: 'checkmate' },
        counts: null,
        analyzing: true,
        onNewGame: () => {},
        onReview: () => {},
        onClose: () => {},
      })
    );
    expect(html).toContain('Analyzing...');
    expect(html).not.toContain('0 mistakes');
    expect(html).not.toContain('>0<');
  });

  it('shows Analysis unavailable if analysis errored without counts', () => {
    const html = renderToStaticMarkup(
      React.createElement(GameOverModal, {
        gameOver: { result: '1-0', reason: 'checkmate' },
        counts: null,
        analyzing: false,
        analysisError: 'Engine failed',
        onNewGame: () => {},
        onReview: () => {},
        onClose: () => {},
      })
    );
    expect(html).toContain('Analysis unavailable');
    expect(html).not.toContain('>0<');
  });

  it('shows player counts for Brilliant, Great, Best, Mistake, and Blunder when ready', () => {
    const html = renderToStaticMarkup(
      React.createElement(GameOverModal, {
        gameOver: { result: '1-0', reason: 'checkmate' },
        counts: { brilliant: 1, great: 2, best: 7, mistake: 3, blunder: 1 },
        analyzing: false,
        onNewGame: () => {},
        onReview: () => {},
        onClose: () => {},
      })
    );
    expect(html).toContain('Brilliant');
    expect(html).toContain('Great');
    expect(html).toContain('Best');
    expect(html).toContain('Mistake');
    expect(html).toContain('Blunder');
    expect(html).toContain('>7<');
    expect(html).not.toContain('Analyzing...');
  });

  it('hides move analysis stats for aborted and variant games', () => {
    const abortedHtml = renderToStaticMarkup(
      React.createElement(GameOverModal, {
        gameOver: { result: null, reason: 'aborted' },
        counts: null,
        analyzing: false,
        onNewGame: () => {},
        onClose: () => {},
      })
    );
    expect(abortedHtml).not.toContain('Analyzing...');
    expect(abortedHtml).not.toContain('Brilliant');

    const variantHtml = renderToStaticMarkup(
      React.createElement(GameOverModal, {
        gameOver: { result: '1-0', reason: 'three_check' },
        variant: 'three_check',
        counts: null,
        analyzing: false,
        onNewGame: () => {},
        onClose: () => {},
      })
    );
    expect(variantHtml).not.toContain('Analyzing...');
    expect(variantHtml).not.toContain('Brilliant');
  });

  it('orders badges by priority (non-zero first: Brilliant > Great > Blunder > Mistake > Best)', () => {
    const ordered = getPrioritizedSummaryBadges({
      brilliant: 0,
      great: 1,
      blunder: 2,
      mistake: 0,
      best: 4,
    });
    expect(ordered.map((b) => b.key)).toEqual([
      'great',
      'blunder',
      'best',
      'brilliant',
      'mistake',
    ]);

    const liveOnly = getPrioritizedSummaryBadges(
      { brilliant: 0, great: 0, blunder: 2, mistake: 1, best: 0 },
      { includeZero: false }
    );
    expect(liveOnly.map((b) => [b.key, b.count])).toEqual([
      ['blunder', 2],
      ['mistake', 1],
    ]);
  });

  it('shows progress and live non-zero counts in priority order while analyzing (no zeros)', () => {
    const html = renderToStaticMarkup(
      React.createElement(GameOverModal, {
        gameOver: { result: '0-1', reason: 'checkmate' },
        counts: null,
        partialCounts: { brilliant: 1, great: 0, blunder: 2, mistake: 1, best: 0 },
        analyzing: true,
        progress: 6,
        total: 12,
        onNewGame: () => {},
        onReview: () => {},
        onClose: () => {},
      })
    );
    expect(html).toContain('Analyzing... (6/12)');
    expect(html).toContain('Brilliant');
    expect(html).toContain('Blunder');
    expect(html).toContain('Mistake');
    expect(html).not.toContain('>Great<');
    expect(html).not.toContain('>0<');
    expect(html.indexOf('Brilliant')).toBeLessThan(html.indexOf('Blunder'));
    expect(html.indexOf('Blunder')).toBeLessThan(html.indexOf('Mistake'));
  });
});
