import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../../api/client.js';

export function PuzzleBoardRunner({
  puzzle,
  allowHelp = true,
  hideControls = false,
  hintTrigger = 0,
  solutionTrigger = 0,
  onSolved,
  onFailed,
}) {
  const [fen, setFen] = useState(puzzle.fen);
  const [moveIdx, setMoveIdx] = useState(0);
  const [status, setStatus] = useState('playing'); // playing | solved | failed
  const [mistakes, setMistakes] = useState(0);
  const [usedHelp, setUsedHelp] = useState(false);
  const [hintStep, setHintStep] = useState(0); // 0 | 1 | 2
  const [showingSolution, setShowingSolution] = useState(false);
  const [feedbackSq, setFeedbackSq] = useState(null); // { square, ok }
  const [inputLocked, setInputLocked] = useState(false);
  const [selectedSq, setSelectedSq] = useState(null);
  const timersRef = useRef([]);

  const clearTimers = () => {
    for (const id of timersRef.current) clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    clearTimers();
    setFen(puzzle.fen);
    setMoveIdx(0);
    setStatus('playing');
    setMistakes(0);
    setUsedHelp(false);
    setHintStep(0);
    setShowingSolution(false);
    setFeedbackSq(null);
    setInputLocked(false);
    setSelectedSq(null);

    apiFetch('/api/puzzles/seen', {
      method: 'POST',
      body: JSON.stringify({ puzzleId: puzzle.id, mode: 'puzzle' }),
    }).catch(() => {});

    // Auto-play Moves[0] after 600ms
    const t = setTimeout(() => {
      try {
        const c = new Chess(puzzle.fen);
        const uci = puzzle.moves[0];
        c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
        setFen(c.fen());
        setMoveIdx(1);
      } catch {
        // ignore
      }
    }, 600);
    timersRef.current.push(t);

    return clearTimers;
  }, [puzzle]);

  const orientation = useMemo(() => {
    try {
      const c = new Chess(puzzle.fen);
      // Moves[0] is opponent's setup move, so user plays the opposite color
      return c.turn() === 'w' ? 'black' : 'white';
    } catch {
      return 'white';
    }
  }, [puzzle]);

  const customSquareStyles = useMemo(() => {
    const styles = {};
    if (selectedSq && status === 'playing' && !showingSolution && moveIdx > 0) {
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
  }, [selectedSq, fen, status, showingSolution, moveIdx, allowHelp, hintStep, puzzle.moves, feedbackSq]);

  const onSquareClick = (square) => {
    if (status !== 'playing' || showingSolution || moveIdx === 0 || inputLocked) return;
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
    if (status !== 'playing' || showingSolution || moveIdx === 0 || inputLocked) return false;
    try {
      const c = new Chess(fen);
      const move = c.move({ from: sourceSquare, to: targetSquare, promotion: 'q' });
      if (!move) return false;

      const uci = `${move.from}${move.to}${move.promotion || ''}`;
      const expected = puzzle.moves[moveIdx];
      const isExpected = uci === expected || (uci.slice(0, 4) === expected.slice(0, 4) && move.promotion);
      const isMate = c.isCheckmate();

      if (!isExpected && !isMate) {
        setInputLocked(true);
        setFeedbackSq({ square: sourceSquare, ok: false });
        const nextMistakes = mistakes + 1;
        setMistakes(nextMistakes);
        const t = setTimeout(() => {
          setFeedbackSq(null);
          setInputLocked(false);
          onFailed?.({ mistakes: nextMistakes, usedHelp });
        }, 800);
        timersRef.current.push(t);
        return false;
      }

      setFeedbackSq({ square: targetSquare, ok: true });
      setFen(c.fen());
      setHintStep(0);

      const nextIdx = moveIdx + 1;
      if (isMate || nextIdx >= puzzle.moves.length) {
        setStatus('solved');
        apiFetch('/api/puzzles/seen', {
          method: 'POST',
          body: JSON.stringify({ puzzleId: puzzle.id, mode: 'puzzle', result: 'solved' }),
        }).catch(() => {});
        onSolved?.({ mistakes, usedHelp });
        return true;
      }

      setMoveIdx(nextIdx);
      const replyUci = puzzle.moves[nextIdx];
      const t = setTimeout(() => {
        try {
          const c2 = new Chess(c.fen());
          c2.move({
            from: replyUci.slice(0, 2),
            to: replyUci.slice(2, 4),
            promotion: replyUci.slice(4) || undefined,
          });
          setFen(c2.fen());
          setMoveIdx(nextIdx + 1);
          if (nextIdx + 1 >= puzzle.moves.length) {
            setStatus('solved');
            onSolved?.({ mistakes, usedHelp });
          }
        } catch {
          // ignore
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
    setUsedHelp(true);
    setShowingSolution(true);
    setStatus('failed');
    onFailed?.({ mistakes: mistakes + 1, usedHelp: true, forced: true });

    let curFen = fen;
    let idx = moveIdx;
    const step = () => {
      if (idx >= puzzle.moves.length) return;
      try {
        const c = new Chess(curFen);
        const uci = puzzle.moves[idx];
        c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
        curFen = c.fen();
        idx += 1;
        setFen(curFen);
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
    <div className="puzzle-board-frame">
      <Chessboard
        id={`puzzle-${puzzle.id}`}
        position={fen}
        boardOrientation={orientation}
        onPieceDrop={onPieceDrop}
        onSquareClick={onSquareClick}
        arePiecesDraggable={status === 'playing' && !showingSolution && moveIdx > 0}
        showBoardNotation={true}
        animationDuration={400}
        customSquareStyles={customSquareStyles}
        customLightSquareStyle={{ backgroundColor: '#ebecd0' }}
        customDarkSquareStyle={{ backgroundColor: '#779556' }}
      />
      {allowHelp && !hideControls && (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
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
