import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { getMoveSound, playChessSound } from '../utils/chessSounds.js';

export function useChessSounds() {
  const { preferences } = useAuth();
  const enabled = preferences?.play_sounds !== undefined ? Boolean(preferences.play_sounds) : true;
  const volume = preferences?.sound_volume ?? 80;
  const theme = preferences?.sound_theme || 'default';
  const playSound = useCallback((kind) => playChessSound(kind, enabled, volume, theme), [enabled, volume, theme]);
  const playMoveSound = useCallback((move, options) => playSound(getMoveSound(move, options)), [playSound]);
  return { playSound, playMoveSound };
}
