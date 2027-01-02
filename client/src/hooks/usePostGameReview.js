import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [countsBySide, setCountsBySide] = useState(null);
  const [accuracies, setAccuracies] = useState(null);
  const [partialCounts, setPartialCounts] = useState(null);
  const [review, setReview] = useState(null);
  const [progress, setProgress] = useState(0);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [retrySeq, setRetrySeq] = useState(0);
  const runIdRef = useRef(0);
  const analyzedKeyRef = useRef(null);

  const retry = useCallback(() => {
    analyzedKeyRef.current = null;
    setError('');
    setRetrySeq((n) => n + 1);
  }, []);

  useEffect(() => {
    const isStandard = !variant || variant === 'standard';
    const isFinished = Boolean(gameOver && gameOver.reason !== 'aborted');

    if (!isFinished || !isStandard || moves.length === 0) {
      runIdRef.current += 1;
      analyzedKeyRef.current = null;
      setAnalyzing(false);
      setCounts(null);
      setCountsBySide(null);
      setAccuracies(null);
      setPartialCounts(null);
      setReview(null);
      setProgress(0);
      setTotal(0);
      setError('');
      return undefined;
    }

    const startFen = initialFen || DEFAULT_START_FEN;
    const initialTurn = startFen.split(' ')[1] === 'b' ? 'b' : 'w';
    const key = `${gameId ?? 'local'}:${moves.length}:${gameOver.result}:${gameOver.reason}:${retrySeq}`;
    if (analyzedKeyRef.current === key) return undefined;
    analyzedKeyRef.current = key;

    const runId = ++runIdRef.current;
    let cancelled = false;
    let completed = false;
    const isCancelled = () => cancelled || runId !== runIdRef.current;

    setAnalyzing(true);
    setCounts(null);
    setCountsBySide(null);
    setAccuracies(null);
    setPartialCounts(null);
    setError('');
    setProgress(0);
    setTotal(moves.length + 1);

    const applyFinalResult = (res) => {
      const whiteCounts = getPlayerCounts(res, moves, 'w', initialTurn);
      const blackCounts = getPlayerCounts(res, moves, 'b', initialTurn);
      const mine = playerColor === 'b' ? blackCounts : whiteCounts;
      setReview(res);
      setCountsBySide({ w: whiteCounts, b: blackCounts });
      setAccuracies({
        w: Number(res.white_accuracy ?? 0),
        b: Number(res.black_accuracy ?? 0),
      });
      setPartialCounts(mine);
      setCounts(mine);
    };

    (async () => {
      try {
        if (gameId && retrySeq === 0) {
          try {
            const existing = await fetchGameReview(gameId);
            if (isCancelled()) return;
            if (existing && existing.classifications?.length === moves.length) {
              completed = true;
              applyFinalResult(existing);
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
        applyFinalResult(result);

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
  }, [gameId, initialFen, moves, gameOver, variant, playerColor, canSave, depth, movetime, retrySeq]);

  return { analyzing, counts, countsBySide, accuracies, partialCounts, review, progress, total, error, retry };
}
