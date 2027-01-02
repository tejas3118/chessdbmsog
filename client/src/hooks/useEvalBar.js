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
      .evaluate({ fen, depth: 12, multiPv: 1 })
      .then((res) => {
        if (!active || !res || res.cancelled) return;
        const line = res.lines?.[0];
        if (!line) return;
        setEvalState({
          scoreCp: line.scoreCp ?? 0,
          mate: line.mate ?? null,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [fen, enabled]);

  return evalState;
}
