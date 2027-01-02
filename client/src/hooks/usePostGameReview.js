import { useEffect, useRef, useState } from 'react';
import {
  analyzeGamePositions,
  fetchGameReview,
  saveGameReview,
} from '../utils/gameAnalysis.js';
import { getPlayerCounts } from '../utils/review.js';

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function usePostGameReview({
  gameId = null,
  initialFen = DEFAULT_START_FEN,
  moves = [],
  gameOver = null,
  variant = 'standard',
  playerColor = 'w',
  canSave = true,
  depth = 10,
  movetime = 350,
}) {
  const [analyzing, setAnalyzing] = useState(false);
  const [counts, setCounts] = useState(null);
  const [partialCounts, setPartialCounts] = useState(null);
  const [review, setReview] = useState(null);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const runIdRef = useRef(0);
  const analyzedKeyRef = useRef(null);

  useEffect(() => {
    const isStandard = !variant || variant === 'standard';
    const isFinished = Boolean(gameOver && gameOver.reason !== 'aborted');

    if (!isFinished || !isStandard || moves.length === 0) {
      runIdRef.current += 1;
      analyzedKeyRef.current = null;
      setAnalyzing(false);
      setCounts(null);
      setPartialCounts(null);
      setReview(null);
      setProgress(0);
      setTotal(0);
      setError('');
      return undefined;
    }

    const startFen = initialFen || DEFAULT_START_FEN;
    const initialTurn = startFen.split(' ')[1] === 'b' ? 'b' : 'w';
    const key = `${gameId ?? 'local'}:${moves.length}:${gameOver.result}:${gameOver.reason}`;
    if (analyzedKeyRef.current === key) return undefined;
    analyzedKeyRef.current = key;

    const runId = ++runIdRef.current;
    let cancelled = false;
    let completed = false;
    const isCancelled = () => cancelled || runId !== runIdRef.current;

    setAnalyzing(true);
    setCounts(null);
    setPartialCounts(null);
    setError('');
    setProgress(0);
    setTotal(moves.length + 1);

    (async () => {
      try {
        if (gameId) {
          try {
            const existing = await fetchGameReview(gameId);
            if (isCancelled()) return;
            if (existing && existing.classifications?.length === moves.length) {
              completed = true;
              const finalCounts = getPlayerCounts(existing, moves, playerColor, initialTurn);
              setReview(existing);
              setPartialCounts(finalCounts);
              setCounts(finalCounts);
              setProgress(moves.length + 1);
              return;
            }
          } catch {
            // Proceed to run fresh analysis if no saved review or fetch failed
          }
        }

        const result = await analyzeGamePositions({
          initialFen: startFen,
          moves,
          depth,
          movetime,
          multiPv: 2,
          shouldCancel: isCancelled,
          onProgress: (done, all, partial) => {
            if (!isCancelled()) {
              setProgress(done);
              setTotal(all);
              if (partial) {
                setPartialCounts(getPlayerCounts(partial, moves, playerColor, initialTurn));
              }
            }
          },
        });

        if (!result || isCancelled()) return;

        completed = true;
        const finalCounts = getPlayerCounts(result, moves, playerColor, initialTurn);
        setReview(result);
        setPartialCounts(finalCounts);
        setCounts(finalCounts);

        if (gameId && canSave) {
          try {
            const saved = await saveGameReview(gameId, result);
            if (!isCancelled() && saved) {
              setReview(saved);
            }
          } catch (saveErr) {
            // Still show analyzed counts even if saving fails (e.g. guest/offline)
            console.warn('Could not save post-game review:', saveErr?.message || saveErr);
          }
        }
      } catch (err) {
        if (!isCancelled()) {
          completed = true;
          setError(err?.message || 'Analysis failed.');
        }
      } finally {
        if (!isCancelled()) {
          setAnalyzing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (!completed && analyzedKeyRef.current === key) {
        analyzedKeyRef.current = null;
      }
    };
  }, [gameId, initialFen, moves, gameOver, variant, playerColor, canSave, depth, movetime]);

  return { analyzing, counts, partialCounts, review, progress, total, error };
}
