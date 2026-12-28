import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { ErrorBoundary } from '../src/components/ErrorBoundary.jsx';

vi.mock('../src/context/AuthContext.jsx', () => ({
  useAuth: () => ({
    user: { id: 1, display_name: 'Tester' },
    preferences: { allow_premoves: true, auto_queen: true, play_sounds: true, sound_volume: 80 },
  }),
}));

vi.mock('../src/api/client.js', () => ({
  apiFetch: vi.fn().mockResolvedValue({ bots: [] }),
}));

import { PlayComputerPage } from '../src/pages/PlayComputerPage.jsx';

describe('PlayComputerPage & ErrorBoundary', () => {
  it('renders PlayComputerPage without throwing', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        ErrorBoundary,
        null,
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(PlayComputerPage)
        )
      )
    );
    expect(html).toContain('Play vs Computer');
  });
});
