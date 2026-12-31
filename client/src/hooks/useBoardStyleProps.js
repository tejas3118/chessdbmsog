import { useAuth } from '../context/AuthContext.jsx';
import { BOARD_THEMES } from '../chess/boardThemes.js';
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
  return getBoardStyleProps(previewPreferences === undefined ? preferences : previewPreferences);
}
