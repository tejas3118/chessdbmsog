import { useEffect, useRef, useState } from 'react';
import { createStockfishEngine } from '../engine/stockfish.js';

export function useEvalBar(fen, enabled) {
  const [evalState, setEvalState] = useState({ scoreCp: 0, mate: null });
  const engineRef = useRef(null);

  useEffect(() => {
    if (!enabled) {
      engineRef.current?.terminate();
      engineRef.current = null;
      return undefined;
    }
    const eng = createStockfishEngine();
    engineRef.current = eng;
    return () => {
      eng.terminate();
      engineRef.current = null;
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || !fen || !engineRef.current) return undefined;
    let active = true;
    engineRef.current
      .evaluatePosition(fen, { depth: 12 })
      .then((res) => {
        if (active && res) {
          setEvalState({ scoreCp: res.scoreCp ?? 0, mate: res.mate ?? null });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fen, enabled]);

  return evalState;
}
