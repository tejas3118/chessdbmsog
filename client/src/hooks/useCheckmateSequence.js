import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';

export const CHECKMATE_SEQUENCE_MS = 5000;

export function findMatedKing(fen) {
  if (!fen) return null;
  try {
    const chess = new Chess(fen);
    if (!chess.isCheckmate()) return null;
    const matedColor = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const sq = board[r][c];
        if (sq && sq.type === 'k' && sq.color === matedColor) {
          return { square: sq.square, color: matedColor };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function useCheckmateSequence({
  gameOver = null,
  fen = null,
  variant = 'standard',
  durationMs = CHECKMATE_SEQUENCE_MS,
}) {
  const isStandard = !variant || variant === 'standard';
  const isCheckmate = Boolean(isStandard && gameOver?.reason === 'checkmate');
  const [phase, setPhase] = useState('idle'); // 'idle' | 'animating' | 'review' | 'closed'

  const matedKing = useMemo(
    () => (isCheckmate ? findMatedKing(fen) : null),
    [isCheckmate, fen]
  );

  useEffect(() => {
    if (!isCheckmate) {
      setPhase('idle');
      return undefined;
    }

    setPhase('animating');
    const timer = setTimeout(() => {
      setPhase('review');
    }, durationMs);

    return () => clearTimeout(timer);
  }, [isCheckmate, gameOver?.result, gameOver?.reason, durationMs]);

  const dismissReview = () => setPhase('closed');

  return {
    isCheckmate,
    phase,
    isAnimating: isCheckmate && phase === 'animating',
    showReview: isCheckmate && phase === 'review',
    matedKingSquare: matedKing?.square || null,
    matedColor: matedKing?.color || null,
    dismissReview,
  };
}
