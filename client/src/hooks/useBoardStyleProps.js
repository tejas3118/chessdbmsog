import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { BOARD_THEMES } from '../chess/boardThemes.js';
import { createCustomPieces, resolvePieceSet } from '../chess/pieceSets.jsx';
import '../styles/boardCoordinates.css';

export function getBoardStyleProps(preferences) {
  const key = preferences?.board_theme;
  const theme = Object.hasOwn(BOARD_THEMES, key) ? BOARD_THEMES[key] : BOARD_THEMES.green;
  const coordinates = preferences?.coordinates ?? 'inside';
  return {
    customLightSquareStyle: { backgroundColor: theme.light, backgroundImage: theme.texture },
    customDarkSquareStyle: { backgroundColor: theme.dark, backgroundImage: theme.texture },
    showBoardNotation: coordinates !== 'none',
    customNotationStyle: coordinates === 'outside' ? {
      '--board-coordinate-position': 'outside',
      paddingLeft: 0,
      paddingRight: 0,
      color: 'var(--text-secondary, #aaa)',
    } : undefined,
  };
}

export function useBoardStyleProps(previewPreferences) {
  const { preferences } = useAuth();
  const activePreferences = previewPreferences === undefined ? preferences : previewPreferences;
  const pieceSet = resolvePieceSet(activePreferences?.piece_set ?? 'neo');
  const [missingSet, setMissingSet] = useState(null);
  const customPieces = useMemo(
    () => createCustomPieces(pieceSet === missingSet ? null : pieceSet, setMissingSet),
    [pieceSet, missingSet]
  );
  return { ...getBoardStyleProps(activePreferences), customPieces };
}
