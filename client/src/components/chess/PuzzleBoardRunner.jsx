import { useBoardStyleProps } from '../../hooks/useBoardStyleProps.js';
import { useBoardAnimations } from '../../hooks/useBoardAnimations.js';
import { useChessSounds } from '../../hooks/useChessSounds.js';
import { getIllegalMoveMessage, notifyIllegalMove } from '../../utils/illegalMove.js';
import { BoardEffectOverlays } from './BoardEffectOverlays.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../../api/client.js';

export function evaluatePuzzleMove({ fen, sourceSquare, targetSquare, moves = [], moveIdx = 0 }) {
  const c = new Chess(fen);
  const move = c.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
  if (!move) return { valid: false };

  const uci = `${move.from}${move.to}${move.promotion || ''}`;
  const expected = moves[moveIdx] || '';
  const isExpected =
    Boolean(expected) &&
    (uci === expected || (uci.slice(0, 4) === expected.slice(0, 4) && Boolean(move.promotion)));
  const isMate = c.isCheckmate();

  if (!isExpected && !isMate) {
    return {
      valid: true,
      outcome: 'incorrect',
      message: 'Incorrect, try again',
      fen: c.fen(),
      move,
    };
  }

  const nextIdx = moveIdx + 1;
  if (isMate || nextIdx >= moves.length) {
    return {
      valid: true,
      outcome: 'solved',
      message: 'Correct! Puzzle solved',
      fen: c.fen(),
      move,
      nextIdx,
    };
  }

  return {
    valid: true,
    outcome: 'continue',
    message: 'Correct, keep going',
    fen: c.fen(),
    move,
    nextIdx,
  };
}

export function PuzzleBoardRunner({
  puzzle,
  mode = 'standard', // 'standard' | 'rush'
  allowHelp = true,
  hideControls = false,
  showSolvedNext = true,
  hintTrigger = 0,
  solutionTrigger = 0,
  onSolved,
  onFailed,
  onNext = null,
  nextLabel = 'Next Puzzle',
}) {
  const isRush = mode === 'rush';
  const boardStyleProps = useBoardStyleProps();
  const { playSound } = useChessSounds();
  const [fen, setFen] = useState(puzzle.fen);
  const [moveIdx, setMoveIdx] = useState(0);
  const [status, setStatus] = useState('playing'); // playing | solved | failed
  const [mistakes, setMistakes] = useState(0);
  const [usedHelp, setUsedHelp] = useState(false);
  const [hintStep, setHintStep] = useState(0); // 0 | 1 | 2
  const [showingSolution, setShowingSolution] = useState(false);
  const [feedbackSq, setFeedbackSq] = useState(null); // { square, ok }
  const [feedbackMsg, setFeedbackMsg] = useState(''); // '' | 'Incorrect, try again' | 'Correct, keep going' | 'Correct! Puzzle solved'
  const [feedbackType, setFeedbackType] = useState(''); // '' | 'error' | 'success'
  const [retryRequired, setRetryRequired] = useState(false);
  const [inputLocked, setInputLocked] = useState(false);
  const [selectedSq, setSelectedSq] = useState(null);
  const [lastMove, setLastMove] = useState(null);
  const boardRef = useRef(null);
  const preMistakeFenRef = useRef(null);
  const timersRef = useRef([]);
  const {
    animationDuration,
    captured,
    promotion,
    illegalFlash,
    triggerIllegalShake,
  } = useBoardAnimations({ fen, containerRef: boardRef });

  const clearTimers = () => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    preMistakeFenRef.current = null;
    setFen(puzzle.fen);
    setMoveIdx(0);
    setStatus('playing');
    setMistakes(0);
    setUsedHelp(false);
    setHintStep(0);
    setShowingSolution(false);
    setFeedbackSq(null);
    setFeedbackMsg('');
    setFeedbackType('');
    setRetryRequired(false);
    setInputLocked(false);
    setSelectedSq(null);
    setLastMove(null);

    apiFetch('/api/puzzles/seen', {
      method: 'POST',
      body: JSON.stringify({ puzzleId: puzzle.id, mode: isRush ? 'rush' : 'puzzle' }),
    }).catch(() => {});

    // Auto-play Moves[0] after 600ms
    const t = setTimeout(() => {
      try {
        const c = new Chess(puzzle.fen);
        const uci = puzzle.moves[0];
        const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
        setFen(c.fen());
        if (m) setLastMove({ from: m.from, to: m.to });
        setMoveIdx(1);
      } catch {
        // ignore
      }
    }, 600);
    timersRef.current.push(t);

    return clearTimers;
  }, [puzzle, isRush]);

  const orientation = useMemo(() => {
    try {
      const c = new Chess(puzzle.fen);
      // Moves[0] is opponent's setup move, so user plays the opposite color
      return c.turn() === 'w' ? 'black' : 'white';
    } catch {
      return 'white';
    }
  }, [puzzle]);

  const canInteract = status === 'playing' && !showingSolution && moveIdx > 0 && !inputLocked && !retryRequired;

  const checkSquare = useMemo(() => {
    try {
      const c = new Chess(fen);
      if (!c.inCheck()) return null;
      const turnColor = c.turn();
      const board = c.board();
      for (let r = 0; r < 8; r += 1) {
        for (let col = 0; col < 8; col += 1) {
          const sq = board[r][col];
          if (sq && sq.type === 'k' && sq.color === turnColor) {
            return sq.square;
          }
        }
      }
    } catch {
      return null;
    }
    return null;
  }, [fen]);

  const customSquareStyles = useMemo(() => {
    const styles = {};
    if (lastMove) {
      styles[lastMove.from] = { backgroundColor: 'rgba(255, 255, 51, 0.35)' };
      styles[lastMove.to] = { backgroundColor: 'rgba(255, 255, 51, 0.45)' };
    }
    if (selectedSq && canInteract) {
      try {
        const c = new Chess(fen);
        const legal = c.moves({ square: selectedSq, verbose: true });
        styles[selectedSq] = { backgroundColor: 'rgba(255, 255, 0, 0.35)' };
        for (const m of legal) {
          styles[m.to] = m.captured
            ? {
                background:
                  'radial-gradient(circle, transparent 56%, rgba(0,0,0,0.28) 58%, rgba(0,0,0,0.28) 74%, transparent 76%)',
              }
            : {
                background: 'radial-gradient(circle, rgba(0,0,0,0.28) 22%, transparent 24%)',
              };
        }
      } catch {
        // ignore
      }
    }
    if (allowHelp && hintStep > 0 && moveIdx < puzzle.moves.length) {
      const expected = puzzle.moves[moveIdx];
      if (hintStep >= 1) {
        styles[expected.slice(0, 2)] = { backgroundColor: 'rgba(250, 204, 21, 0.55)' };
      }
      if (hintStep >= 2) {
        styles[expected.slice(2, 4)] = { backgroundColor: 'rgba(129, 182, 76, 0.6)' };
      }
    }
    if (feedbackSq) {
      styles[feedbackSq.square] = {
        backgroundColor: feedbackSq.ok ? 'rgba(129, 182, 76, 0.65)' : 'rgba(224, 90, 71, 0.72)',
      };
    }
    return styles;
  }, [lastMove, selectedSq, canInteract, fen, allowHelp, hintStep, moveIdx, puzzle.moves, feedbackSq]);

  const handleRetry = () => {
    if (preMistakeFenRef.current) {
      setFen(preMistakeFenRef.current);
      preMistakeFenRef.current = null;
    }
    setFeedbackSq(null);
    setFeedbackMsg('');
    setFeedbackType('');
    setRetryRequired(false);
    setInputLocked(false);
    setSelectedSq(null);
    setLastMove(null);
  };

  const onSquareClick = (square) => {
    if (!canInteract) return;
    if (selectedSq && selectedSq !== square) {
      try {
        const c = new Chess(fen);
        const legal = c.moves({ square: selectedSq, verbose: true });
        if (legal.some((m) => m.to === square)) {
          setSelectedSq(null);
          onPieceDrop(selectedSq, square);
          return;
        }
      } catch {
        // ignore
      }
    }
    try {
      const c = new Chess(fen);
      const piece = c.get(square);
      if (piece && piece.color === c.turn()) {
        setSelectedSq(square === selectedSq ? null : square);
      } else {
        setSelectedSq(null);
      }
    } catch {
      setSelectedSq(null);
    }
  };

  const onPieceDrop = (sourceSquare, targetSquare) => {
    if (!canInteract || sourceSquare === targetSquare) return false;
    try {
      const result = evaluatePuzzleMove({
        fen,
        sourceSquare,
        targetSquare,
        moves: puzzle.moves,
        moveIdx,
      });
      if (!result.valid) {
        const msg = getIllegalMoveMessage({ fen, from: sourceSquare, to: targetSquare });
        if (msg) {
          triggerIllegalShake(sourceSquare);
          playSound('illegal');
          notifyIllegalMove(msg);
        }
        return false;
      }

      setLastMove({ from: sourceSquare, to: targetSquare });

      if (result.outcome === 'incorrect') {
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        setSelectedSq(null);
        preMistakeFenRef.current = fen;
        setFen(result.fen);
        setFeedbackSq({ square: targetSquare, ok: false });
        setFeedbackMsg(result.message);
        setFeedbackType('error');

        if (isRush) {
          setInputLocked(true);
          const t = setTimeout(() => {
            setFeedbackSq(null);
            setInputLocked(false);
            onFailed?.({ mistakes: nextMistakes, usedHelp, firstTry: false });
          }, 800);
          timersRef.current.push(t);
        } else {
          setRetryRequired(true);
          onFailed?.({ mistakes: nextMistakes, usedHelp, firstTry: false });
        }
        return true;
      }

      setFeedbackSq({ square: targetSquare, ok: true });
      setFeedbackMsg(result.message);
      setFeedbackType('success');
      setFen(result.fen);
      setHintStep(0);
      setRetryRequired(false);

      if (result.outcome === 'solved') {
        const firstTry = mistakes === 0 && !usedHelp;
        setStatus('solved');
        apiFetch('/api/puzzles/seen', {
          method: 'POST',
          body: JSON.stringify({
            puzzleId: puzzle.id,
            mode: isRush ? 'rush' : 'puzzle',
            result: firstTry ? 'solved' : 'solved_after_mistake',
          }),
        }).catch(() => {});
        onSolved?.({ mistakes, usedHelp, firstTry });
        return true;
      }

      const nextIdx = result.nextIdx;
      setMoveIdx(nextIdx);
      setInputLocked(true);
      const replyUci = puzzle.moves[nextIdx];
      const t = setTimeout(() => {
        try {
          const c2 = new Chess(result.fen);
          const reply = c2.move({
            from: replyUci.slice(0, 2),
            to: replyUci.slice(2, 4),
            promotion: replyUci.slice(4) || undefined,
          });
          setFen(c2.fen());
          if (reply) setLastMove({ from: reply.from, to: reply.to });
          setMoveIdx(nextIdx + 1);
          setInputLocked(false);
          if (nextIdx + 1 >= puzzle.moves.length) {
            const firstTry = mistakes === 0 && !usedHelp;
            setStatus('solved');
            setFeedbackMsg('Correct! Puzzle solved');
            setFeedbackType('success');
            onSolved?.({ mistakes, usedHelp, firstTry });
          }
        } catch {
          setInputLocked(false);
        }
      }, 600);
      timersRef.current.push(t);
      return true;
    } catch {
      return false;
    }
  };

  const handleShowSolution = () => {
    if (!allowHelp || status !== 'playing' || showingSolution) return;
    clearTimers();
    const startFen = preMistakeFenRef.current || fen;
    preMistakeFenRef.current = null;
    setFen(startFen);
    setUsedHelp(true);
    setShowingSolution(true);
    setRetryRequired(false);
    setInputLocked(false);
    setStatus('failed');
    setFeedbackMsg('');
    setFeedbackType('');
    onFailed?.({ mistakes: mistakes + 1, usedHelp: true, forced: true, firstTry: false });

    let curFen = startFen;
    let idx = moveIdx;
    const step = () => {
      if (idx >= puzzle.moves.length) return;
      try {
        const c = new Chess(curFen);
        const uci = puzzle.moves[idx];
        const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
        curFen = c.fen();
        idx += 1;
        setFen(curFen);
        if (m) setLastMove({ from: m.from, to: m.to });
        setMoveIdx(idx);
        if (idx < puzzle.moves.length) {
          timersRef.current.push(setTimeout(step, 1000));
        }
      } catch {
        // ignore
      }
    };
    timersRef.current.push(setTimeout(step, 1000));
  };

  useEffect(() => {
    if (hintTrigger > 0 && allowHelp && status === 'playing' && !showingSolution) {
      setUsedHelp(true);
      setHintStep((h) => Math.min(2, h + 1));
    }
  }, [hintTrigger]);

  useEffect(() => {
    if (solutionTrigger > 0) {
      handleShowSolution();
    }
  }, [solutionTrigger]);

  return (
    <div className="puzzle-board-stack">
      <div ref={boardRef} className="puzzle-board-frame" style={{ position: 'relative' }}>
        <Chessboard
          {...boardStyleProps}
          id={`puzzle-${puzzle.id}`}
          position={fen}
          boardOrientation={orientation}
          onPieceDrop={onPieceDrop}
          onSquareClick={onSquareClick}
          arePiecesDraggable={canInteract}
          animationDuration={animationDuration}
          customSquareStyles={customSquareStyles}
        />
        <BoardEffectOverlays
          orientation={orientation}
          checkSquare={checkSquare}
          captured={captured}
          promotion={promotion}
          illegalFlash={illegalFlash}
        />
      </div>

      {feedbackMsg && (
        <div
          role={feedbackType === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`alert ${feedbackType === 'error' ? 'alert-error' : 'alert-success'}`}
          style={{
            margin: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            flexWrap: 'wrap',
          }}
        >
          <span style={{ fontWeight: 700 }}>
            {feedbackMsg}
            {status === 'solved' && !isRush && showSolvedNext && onNext ? ' Next puzzle?' : ''}
          </span>

          {!isRush && retryRequired && (
            <button type="button" className="btn btn-secondary" onClick={handleRetry}>
              Retry
            </button>
          )}

          {!isRush && status === 'solved' && showSolvedNext && onNext && (
            <button type="button" className="btn btn-primary" onClick={onNext}>
              {nextLabel}
            </button>
          )}
        </div>
      )}

      {allowHelp && !hideControls && (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={status !== 'playing' || showingSolution}
            onClick={() => {
              setUsedHelp(true);
              setHintStep((h) => Math.min(2, h + 1));
            }}
          >
            Hint
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={status !== 'playing' || showingSolution}
            onClick={handleShowSolution}
          >
            Show Solution
          </button>
        </div>
      )}
    </div>
  );
}
