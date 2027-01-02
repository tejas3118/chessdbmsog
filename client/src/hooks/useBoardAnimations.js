import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BOARD_ILLEGAL_SHAKE_MS,
  detectBoardEffects,
  getBoardAnimationDuration,
  isValidSquare,
  prefersReducedMotion,
  shakeBoardSquare,
} from '../utils/boardAnimations.js';

export function useBoardAnimations({ fen, containerRef, preferences }) {
  const prevFenRef = useRef(fen);
  const seqRef = useRef(0);
  const timersRef = useRef([]);
  const [captured, setCaptured] = useState(null);
  const [promotion, setPromotion] = useState(null);
  const [illegalFlash, setIllegalFlash] = useState(null);

  const animationDuration = getBoardAnimationDuration(preferences);

  useEffect(() => {
    return () => {
      for (const id of timersRef.current) clearTimeout(id);
      timersRef.current = [];
    };
  }, []);

  useEffect(() => {
    const prevFen = prevFenRef.current;
    prevFenRef.current = fen;
    if (!fen || !prevFen || prevFen === fen) return;
    if (prefersReducedMotion() || preferences?.animations_enabled === false) return;

    const fx = detectBoardEffects(prevFen, fen);
    if (fx.captured) {
      seqRef.current += 1;
      const key = seqRef.current;
      setCaptured({ ...fx.captured, key });
      const t = setTimeout(() => {
        setCaptured((cur) => (cur?.key === key ? null : cur));
      }, 270);
      timersRef.current.push(t);
    }
    if (fx.promotion) {
      seqRef.current += 1;
      const key = seqRef.current;
      setPromotion({ ...fx.promotion, key });
      const t = setTimeout(() => {
        setPromotion((cur) => (cur?.key === key ? null : cur));
      }, 320);
      timersRef.current.push(t);
    }
  }, [fen, preferences?.animations_enabled]);

  const triggerIllegalShake = useCallback(
    (square) => {
      if (!isValidSquare(square)) return;
      if (prefersReducedMotion() || preferences?.animations_enabled === false) return;
      shakeBoardSquare(containerRef?.current, square, preferences);
      seqRef.current += 1;
      const key = seqRef.current;
      setIllegalFlash({ square, key });
      const t = setTimeout(() => {
        setIllegalFlash((cur) => (cur?.key === key ? null : cur));
      }, BOARD_ILLEGAL_SHAKE_MS + 20);
      timersRef.current.push(t);
    },
    [containerRef, preferences]
  );

  return {
    animationDuration,
    captured,
    promotion,
    illegalFlash,
    triggerIllegalShake,
  };
}
