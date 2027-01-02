import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { findMatedKing, CHECKMATE_SEQUENCE_MS } from '../src/hooks/useCheckmateSequence.js';

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({ preferences: { coach_id: 1, coach_voice: false } }),
}));

vi.mock('../src/api/client.js', () => ({
  apiFetch: vi.fn().mockResolvedValue({ coaches: [] }),
}));

import { CheckmateReviewPanel, getCheckmatePopupTitle } from '../src/components/chess/CheckmateReviewPanel.jsx';

describe('checkmate popup sequence', () => {
  it('uses a 5-second total animation and pause duration', () => {
    expect(CHECKMATE_SEQUENCE_MS).toBe(5000);
  });

  it('finds the mated king square and color for checkmate positions only', () => {
    const foolsMateFen = 'rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3';
    expect(findMatedKing(foolsMateFen)).toEqual({ square: 'e1', color: 'w' });

    const backRankMateFen = '4R1k1/5ppp/8/8/8/8/5PPP/6K1 b - - 1 1';
    expect(findMatedKing(backRankMateFen)).toEqual({ square: 'g8', color: 'b' });

    const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    expect(findMatedKing(startFen)).toBeNull();
  });

  it('computes the exact title for player vs local/both-sides checkmate', () => {
    expect(getCheckmatePopupTitle({ result: '1-0', userColor: 'w' })).toBe('You won!');
    expect(getCheckmatePopupTitle({ result: '0-1', userColor: 'w' })).toBe('You lost');
    expect(getCheckmatePopupTitle({ result: '0-1', userColor: 'b' })).toBe('You won!');
    expect(getCheckmatePopupTitle({ result: '1-0', userColor: null })).toBe('White Won');
    expect(getCheckmatePopupTitle({ result: '0-1', userColor: null })).toBe('Black Won');
  });

  it('renders Analyzing... with progress and no zeros before analysis finishes', () => {
    const html = renderToStaticMarkup(
      React.createElement(CheckmateReviewPanel, {
        result: '0-1',
        userColor: 'w',
        analyzing: true,
        progress: 4,
        total: 10,
        onClose: () => {},
      })
    );
    expect(html).toContain('role="dialog"');
    expect(html).toContain('You lost');
    expect(html).toContain('By Checkmate');
    expect(html).toContain('Analyzing... (4/10)');
    expect(html).not.toContain('0.0%');
    expect(html).not.toContain('>0<');
    expect(html).toContain('Close coach review');
  });

  it('renders error message with Retry button when analysis fails', () => {
    const html = renderToStaticMarkup(
      React.createElement(CheckmateReviewPanel, {
        result: '1-0',
        userColor: 'w',
        analysisError: 'Worker crashed',
        onRetry: () => {},
        onClose: () => {},
      })
    );
    expect(html).toContain('Analysis failed: Worker crashed');
    expect(html).toContain('Retry');
    expect(html).not.toContain('>0<');
  });

  it('renders both White and Black accuracy and top 3 stat cards once analysis completes', () => {
    const html = renderToStaticMarkup(
      React.createElement(CheckmateReviewPanel, {
        result: '0-1',
        userColor: null,
        rating: 224,
        ratingDelta: -8,
        accuracies: { w: 91.4, b: 64.2 },
        countsBySide: {
          w: { brilliant: 0, great: 0, best: 3, mistake: 2, blunder: 3 },
          b: { brilliant: 1, great: 2, best: 8, mistake: 0, blunder: 0 },
        },
        onReview: () => {},
        onNewGame: () => {},
        onRematch: () => {},
        onClose: () => {},
      })
    );
    expect(html).toContain('224');
    expect(html).toContain('-8');
    expect(html).toContain('Black Won');
    expect(html).toContain('By Checkmate');
    expect(html).toContain('91.4%');
    expect(html).toContain('64.2%');
    expect(html).toContain('Brilliant');
    expect(html).toContain('Great');
    expect(html).toContain('Best');
    expect(html).toContain('Both sides');
    expect(html).toContain('Game Review');
    expect(html).toContain('New Game');
    expect(html).toContain('Rematch');
  });
});
