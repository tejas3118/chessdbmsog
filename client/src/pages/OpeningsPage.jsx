import { useBoardStyleProps } from '../hooks/useBoardStyleProps.js';
import { useBoardAnimations } from '../hooks/useBoardAnimations.js';
import { useChessSounds } from '../hooks/useChessSounds.js';
import { getIllegalMoveMessage, notifyIllegalMove } from '../utils/illegalMove.js';
import { BoardEffectOverlays } from '../components/chess/BoardEffectOverlays.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { EvalBar } from '../components/chess/EvalBar.jsx';
import { useEvalBar } from '../hooks/useEvalBar.js';
import { evalBarWhitePercent, formatScore } from '../utils/analysisHelpers.js';
import {
  checkPracticeMove,
  clearCourseProgress,
  computeVariationStartState,
  describeOpeningMove,
  isPopularOpening,
  loadCourseProgress,
  parseOpeningUcis,
  saveCourseProgress,
  sortFamiliesPopularFirst,
} from '../utils/openingsHelpers.js';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function OpeningsPage() {
  const navigate = useNavigate();
  const boardStyleProps = useBoardStyleProps();
  const { playSound } = useChessSounds();
  const boardWrapRef = useRef(null);
  const [search, setSearch] = useState('');
  const [families, setFamilies] = useState([]);
  const [selectedFamily, setSelectedFamily] = useState('');
  const [variations, setVariations] = useState([]);
  const [selectedOpening, setSelectedOpening] = useState(null);
  const [ply, setPly] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [branches, setBranches] = useState([]);
  const [evalOn, setEvalOn] = useState(true);
  const [bestMoveArrow, setBestMoveArrow] = useState([]);
  const [bestLine, setBestLine] = useState('');
  const [tryFen, setTryFen] = useState(null);

  // Practice mode state (Learn mode is ON by default)
  const [practiceMode, setPracticeMode] = useState(false);
  const [practiceStyle, setPracticeStyle] = useState('learn'); // 'learn' | 'test'
  const [practiceColor, setPracticeColor] = useState('w'); // 'w' | 'b'
  const [practiceFeedback, setPracticeFeedback] = useState('');
  const [practiceFeedbackType, setPracticeFeedbackType] = useState(''); // '' | 'error' | 'success'
  const [practiceDone, setPracticeDone] = useState(false);
  const [showPracticeHint, setShowPracticeHint] = useState(false);
  const [opponentNote, setOpponentNote] = useState('');
  const [courseMode, setCourseMode] = useState(false);
  const [coursePaused, setCoursePaused] = useState(false);
  const [courseIdx, setCourseIdx] = useState(0);
  const [courseSkippedCount, setCourseSkippedCount] = useState(0);
  const [courseComplete, setCourseComplete] = useState(false);
  const [savedCourse, setSavedCourse] = useState(null);
  const replyTimerRef = useRef(null);
  const advanceTimerRef = useRef(null);
  const coursePausedRef = useRef(false);

  useEffect(() => {
    coursePausedRef.current = coursePaused;
  }, [coursePaused]);

  const clearReplyTimer = () => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  };

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  useEffect(() => () => {
    clearReplyTimer();
    clearAdvanceTimer();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      apiFetch(`/api/openings/families?q=${encodeURIComponent(search)}`).then((d) =>
        setFamilies(sortFamiliesPopularFirst(d.families || []))
      );
    }, 150);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    if (!selectedFamily) {
      setVariations([]);
      setSavedCourse(null);
      return;
    }
    apiFetch(`/api/openings?family=${encodeURIComponent(selectedFamily)}`).then((d) => {
      const list = d.openings || [];
      setVariations(list);
      const saved = loadCourseProgress(selectedFamily, practiceColor);
      setSavedCourse(saved && saved.courseIdx >= 0 && saved.courseIdx < list.length ? saved : null);
      if (list.length > 0 && !selectedOpening) {
        setSelectedOpening(list[0]);
        setPly(0);
      }
    });
  }, [selectedFamily, practiceColor]);

  const { fens, sans, ucis } = useMemo(() => {
    if (!selectedOpening) return { fens: [START_FEN], sans: [], ucis: [] };
    const c = new Chess();
    const fenList = [c.fen()];
    const sanList = [];
    const uciList = selectedOpening.uci ? selectedOpening.uci.split(' ').filter(Boolean) : [];
    for (const uci of uciList) {
      try {
        const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4) || undefined });
        if (m) {
          sanList.push(m.san);
          fenList.push(c.fen());
        }
      } catch {
        break;
      }
    }
    return { fens: fenList, sans: sanList, ucis: uciList };
  }, [selectedOpening]);

  const maxPly = sans.length;

  useEffect(() => {
    if (!autoplay || practiceMode) return undefined;
    if (ply >= maxPly) {
      setAutoplay(false);
      return undefined;
    }
    const id = setTimeout(() => setPly((p) => Math.min(maxPly, p + 1)), 750);
    return () => clearTimeout(id);
  }, [autoplay, practiceMode, ply, maxPly]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || practiceMode) return;
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(0, p - 1));
      if (e.key === 'ArrowRight') setPly((p) => Math.min(maxPly, p + 1));
      if (e.key === 'ArrowUp') setPly(0);
      if (e.key === 'ArrowDown') setPly(maxPly);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maxPly, practiceMode]);

  useEffect(() => {
    const prefix = ucis.slice(0, ply).join(' ');
    apiFetch(`/api/openings/branches?uciPrefix=${encodeURIComponent(prefix)}`).then((d) =>
      setBranches(d.branches || [])
    );
  }, [ply, ucis]);

  const fenAtPly = (opening, targetPly) => {
    const c = new Chess();
    const list = parseOpeningUcis(opening);
    for (let i = 0; i < targetPly && i < list.length; i += 1) {
      try {
        c.move({
          from: list[i].slice(0, 2),
          to: list[i].slice(2, 4),
          promotion: list[i].slice(4) || undefined,
        });
      } catch {
        break;
      }
    }
    return c.fen();
  };

  const launchVariationAtPly = (targetOpening, side, style, startPly = 0, skippedCount = 0) => {
    clearReplyTimer();
    clearAdvanceTimer();
    setAutoplay(false);
    setTryFen(null);
    setBestMoveArrow([]);
    setBestLine('');
    setSelectedOpening(targetOpening);
    setPracticeMode(true);
    setPracticeStyle(style);
    setPracticeColor(side);
    setPracticeDone(false);
    setShowPracticeHint(false);
    setOpponentNote('');
    setCourseSkippedCount(skippedCount);

    const targetUcis = parseOpeningUcis(targetOpening);
    const clampedStart = Math.min(Math.max(0, startPly), Math.max(0, targetUcis.length - 1));
    setPly(clampedStart);

    const turnAtStart = clampedStart % 2 === 0 ? 'w' : 'b';
    if (turnAtStart !== side && targetUcis.length > clampedStart) {
      setPracticeFeedback('Watching opponent move...');
      setPracticeFeedbackType('');
      const fenBefore = fenAtPly(targetOpening, clampedStart);
      const oppDesc = describeOpeningMove(fenBefore, targetUcis[clampedStart], { perspective: 'opponent' });
      replyTimerRef.current = setTimeout(() => {
        if (coursePausedRef.current) return;
        const nextPly = clampedStart + 1;
        setPly(nextPly);
        if (oppDesc) {
          setOpponentNote(`${oppDesc.instruction}${oppDesc.reason ? ` ${oppDesc.reason}` : ''}`);
        }
        if (nextPly >= targetUcis.length) {
          setPracticeDone(true);
          setPracticeFeedback('Well done');
          setPracticeFeedbackType('success');
        } else {
          setPracticeFeedback('Your turn — play your reply.');
          setPracticeFeedbackType('');
        }
      }, 650);
    } else {
      setPracticeFeedback(
        skippedCount > 0
          ? `New branch (${targetOpening.name}) — play from here.`
          : 'Your turn — follow the opening.'
      );
      setPracticeFeedbackType('');
    }
  };

  const startPractice = (targetOpening = selectedOpening, side = practiceColor, style = practiceStyle) => {
    if (!targetOpening) return;
    setCourseMode(false);
    setCoursePaused(false);
    setCourseComplete(false);
    launchVariationAtPly(targetOpening, side, style, 0, 0);
  };

  const loadCourseVariation = (idx, prevOpening = null, side = practiceColor, style = practiceStyle) => {
    if (variations.length === 0) return;
    if (idx >= variations.length) {
      clearReplyTimer();
      clearAdvanceTimer();
      setCourseComplete(true);
      setPracticeDone(true);
      setPracticeFeedback(`Well done! You completed all ${variations.length} variations.`);
      setPracticeFeedbackType('success');
      const doneData = { courseIdx: variations.length - 1, completedCount: variations.length, completed: true };
      saveCourseProgress(selectedFamily, side, doneData);
      setSavedCourse(doneData);
      return;
    }

    const target = variations[idx];
    const prevUcis = prevOpening ? parseOpeningUcis(prevOpening) : [];
    const nextUcis = parseOpeningUcis(target);
    const { startPly, skippedCount } = computeVariationStartState(prevUcis, nextUcis, side);

    setCourseMode(true);
    setCourseComplete(false);
    setCourseIdx(idx);
    const progressData = { courseIdx: idx, completedCount: idx, completed: false };
    saveCourseProgress(selectedFamily, side, progressData);
    setSavedCourse(progressData);

    launchVariationAtPly(target, side, style, startPly, skippedCount);
  };

  const startCourse = (startIndex = 0, side = practiceColor) => {
    if (variations.length === 0) return;
    const safeIdx = Math.max(0, Math.min(startIndex, variations.length - 1));
    const prev = safeIdx > 0 ? variations[safeIdx - 1] : null;
    setCoursePaused(false);
    coursePausedRef.current = false;
    loadCourseVariation(safeIdx, prev, side, 'learn');
  };

  const scheduleCourseAdvance = (currentIdx) => {
    clearAdvanceTimer();
    const nextIdx = currentIdx + 1;
    if (nextIdx >= variations.length) {
      setCourseComplete(true);
      setPracticeFeedback(`Well done! You completed all ${variations.length} variations.`);
      setPracticeFeedbackType('success');
      const doneData = { courseIdx: variations.length - 1, completedCount: variations.length, completed: true };
      saveCourseProgress(selectedFamily, practiceColor, doneData);
      setSavedCourse(doneData);
      return;
    }

    advanceTimerRef.current = setTimeout(() => {
      if (coursePausedRef.current) return;
      loadCourseVariation(nextIdx, variations[currentIdx], practiceColor, practiceStyle);
    }, 1100);
  };

  const stopPractice = () => {
    clearReplyTimer();
    clearAdvanceTimer();
    setPracticeMode(false);
    setCourseMode(false);
    setCoursePaused(false);
    setCourseSkippedCount(0);
    setCourseComplete(false);
    setPracticeFeedback('');
    setPracticeFeedbackType('');
    setPracticeDone(false);
    setShowPracticeHint(false);
    setOpponentNote('');
  };

  const handleToggleCoursePause = () => {
    const nextPaused = !coursePaused;
    setCoursePaused(nextPaused);
    coursePausedRef.current = nextPaused;
    if (nextPaused) {
      clearAdvanceTimer();
      clearReplyTimer();
    } else if (practiceDone && !courseComplete && courseIdx + 1 < variations.length) {
      loadCourseVariation(courseIdx + 1, variations[courseIdx], practiceColor, practiceStyle);
    } else if (!practiceDone) {
      const turnNow = ply % 2 === 0 ? 'w' : 'b';
      if (turnNow !== practiceColor && ply < ucis.length) {
        const oppDesc = describeOpeningMove(currentFen, ucis[ply], { perspective: 'opponent' });
        replyTimerRef.current = setTimeout(() => {
          const nextPly = ply + 1;
          setPly(Math.min(maxPly, nextPly));
          if (oppDesc) {
            setOpponentNote(`${oppDesc.instruction}${oppDesc.reason ? ` ${oppDesc.reason}` : ''}`);
          }
          if (nextPly >= ucis.length) {
            setPracticeDone(true);
            setPracticeFeedback('Well done');
            setPracticeFeedbackType('success');
            if (courseMode) scheduleCourseAdvance(courseIdx);
          }
        }, 450);
      }
    }
  };

  const handleSkipVariation = () => {
    if (!courseMode || variations.length === 0) return;
    clearReplyTimer();
    clearAdvanceTimer();
    setCoursePaused(false);
    coursePausedRef.current = false;
    loadCourseVariation(courseIdx + 1, variations[courseIdx], practiceColor, practiceStyle);
  };

  const handleRestartCourse = () => {
    clearCourseProgress(selectedFamily, practiceColor);
    setSavedCourse(null);
    startCourse(0, practiceColor);
  };

  const handleNextLine = () => {
    if (variations.length === 0) return;
    if (courseMode) {
      handleSkipVariation();
      return;
    }
    const currentIdx = variations.findIndex((v) => v.id === selectedOpening?.id);
    const nextIdx = (currentIdx + 1) % variations.length;
    const nextOpening = variations[nextIdx];
    setSelectedOpening(nextOpening);
    startPractice(nextOpening, practiceColor, practiceStyle);
  };

  const currentFen = tryFen || fens[Math.min(ply, fens.length - 1)];
  const {
    animationDuration,
    captured,
    promotion,
    illegalFlash,
    triggerIllegalShake,
  } = useBoardAnimations({ fen: currentFen, containerRef: boardWrapRef });
  const evalState = useEvalBar(currentFen, Boolean(selectedFamily) && evalOn && !practiceMode);

  const openingCheckSquare = useMemo(() => {
    try {
      const c = new Chess(currentFen);
      if (!c.inCheck()) return null;
      const turnColor = c.turn();
      const board = c.board();
      for (let r = 0; r < 8; r += 1) {
        for (let col = 0; col < 8; col += 1) {
          const sq = board[r][col];
          if (sq && sq.type === 'k' && sq.color === turnColor) return sq.square;
        }
      }
    } catch {
      return null;
    }
    return null;
  }, [currentFen]);

  const nextMoveInfo = useMemo(() => {
    if (tryFen || ply >= ucis.length || !ucis[ply]) return null;
    const uci = ucis[ply];
    const san = sans[ply] || uci;
    const from = uci.slice(0, 2);
    const to = uci.slice(2, 4);
    const moveNumber = Math.floor(ply / 2) + 1;
    const side = ply % 2 === 0 ? 'White' : 'Black';
    const desc = describeOpeningMove(currentFen, uci, { perspective: 'player' });
    return {
      uci,
      san,
      from,
      to,
      moveNumber,
      side,
      instruction: desc?.instruction || `Move your piece from ${from} to ${to}`,
      reason: desc?.reason || '',
    };
  }, [tryFen, ply, ucis, sans, currentFen]);

  const isLearnMode = practiceStyle === 'learn';
  const shouldShowOpeningArrow = Boolean(
    nextMoveInfo && (!practiceMode || isLearnMode || showPracticeHint)
  );
  const boardArrows = bestMoveArrow.length > 0
    ? bestMoveArrow
    : shouldShowOpeningArrow
      ? [[nextMoveInfo.from, nextMoveInfo.to, '#81b64c']]
      : [];
  const boardSquareStyles = shouldShowOpeningArrow
    ? {
        [nextMoveInfo.from]: { backgroundColor: 'rgba(250, 204, 21, 0.35)' },
        [nextMoveInfo.to]: { backgroundColor: 'rgba(129, 182, 76, 0.45)' },
      }
    : {};

  const handlePlayWithCoach = () => {
    const openingName = selectedOpening?.name || selectedFamily || '';
    const playedUcis = tryFen ? '' : ucis.slice(0, ply).join(' ');
    const params = new URLSearchParams();
    params.set('fen', currentFen);
    if (openingName) params.set('opening', openingName);
    if (playedUcis) params.set('uci', playedUcis);
    params.set('color', practiceColor === 'b' ? 'black' : 'white');
    navigate(`/play/coach?${params.toString()}`);
  };

  const handleBoardDrop = (from, to) => {
    if (from === to) return false;
    const illegalMsg = getIllegalMoveMessage({ fen: currentFen, from, to });
    if (illegalMsg) {
      triggerIllegalShake(from);
      playSound('illegal');
      notifyIllegalMove(illegalMsg);
      return false;
    }

    if (practiceMode) {
      if (practiceDone) return false;
      const expectedTurn = ply % 2 === 0 ? 'w' : 'b';
      if (expectedTurn !== practiceColor) return false;

      const res = checkPracticeMove({
        fen: currentFen,
        from,
        to,
        promotion: 'q',
        ucis,
        ply,
      });
      if (!res.valid) return false;

      if (!res.correct) {
        setPracticeFeedback('Try again');
        setPracticeFeedbackType('error');
        return false;
      }

      setPly(res.nextPly);
      setBestMoveArrow([]);
      setBestLine('');
      setShowPracticeHint(false);

      if (res.done) {
        setPracticeDone(true);
        setPracticeFeedback('Well done');
        setPracticeFeedbackType('success');
        if (courseMode && !coursePausedRef.current) {
          scheduleCourseAdvance(courseIdx);
        }
        return true;
      }

      setPracticeFeedback('Correct! Keep going.');
      setPracticeFeedbackType('success');

      // Auto-play the opponent's reply in the opening line and explain what it did
      const replyUci = ucis[res.nextPly];
      const fenBeforeReply = res.fen;
      const oppDesc = replyUci
        ? describeOpeningMove(fenBeforeReply, replyUci, { perspective: 'opponent' })
        : null;
      clearReplyTimer();
      replyTimerRef.current = setTimeout(() => {
        if (coursePausedRef.current) return;
        const afterReplyPly = res.nextPly + 1;
        setPly(Math.min(maxPly, afterReplyPly));
        if (oppDesc) {
          setOpponentNote(`${oppDesc.instruction}${oppDesc.reason ? ` ${oppDesc.reason}` : ''}`);
        }
        if (afterReplyPly >= ucis.length) {
          setPracticeDone(true);
          setPracticeFeedback('Well done');
          setPracticeFeedbackType('success');
          if (courseMode) {
            scheduleCourseAdvance(courseIdx);
          }
        }
      }, 650);
      return true;
    }

    try {
      const c = new Chess(currentFen);
      const m = c.move({ from, to, promotion: 'q' });
      if (!m) return false;
      setAutoplay(false);
      setBestMoveArrow([]);
      setBestLine('');
      setTryFen(c.fen());
      return true;
    } catch {
      return false;
    }
  };

  const handleShowBestMove = async () => {
    const { createStockfishEngine } = await import('../engine/stockfish.js');
    const eng = createStockfishEngine();
    try {
      const res = await eng.evaluate({ fen: currentFen, depth: 12, multiPv: 1 });
      if (res?.cancelled) return;
      const move = res?.bestmove;
      if (move && move.length >= 4) {
        setBestMoveArrow([[move.slice(0, 2), move.slice(2, 4), '#81b64c']]);
        const pvLine = res.lines?.[0]?.pv;
        const pvText = Array.isArray(pvLine) ? pvLine.slice(0, 6).join(' ') : (pvLine || '');
        setBestLine(pvText || move);
      }
    } finally {
      eng.terminate();
    }
  };

  return (
    <div className="dash-stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Openings</h1>
        <input
          type="search"
          placeholder="Search openings or ECO..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ minWidth: 240 }}
        />
      </div>

      {!selectedFamily ? (
        <div className="grid grid-3">
          {families.map((f) => {
            const popular = isPopularOpening(f.family);
            return (
              <button
                key={f.family}
                type="button"
                className="card"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  color: 'var(--text-primary)',
                  borderColor: popular ? 'var(--accent)' : undefined,
                }}
                onClick={() => {
                  setSelectedFamily(f.family);
                  setSelectedOpening(null);
                  stopPractice();
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                  <strong>{f.family}</strong>
                  <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>{f.min_eco}</span>
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '0.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>{f.count} variations</span>
                  {popular && (
                    <span style={{ color: 'var(--accent)', fontWeight: 700, fontSize: '0.74rem' }}>
                      Popular
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="play-shell">
          <div
            className="play-landing-board-col"
            onWheel={(e) => {
              if (practiceMode) return;
              if (e.deltaY > 0) setPly((p) => Math.min(maxPly, p + 1));
              else if (e.deltaY < 0) setPly((p) => Math.max(0, p - 1));
            }}
          >
            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'stretch' }}>
              {evalOn && !practiceMode && (
                <EvalBar
                  whitePct={evalBarWhitePercent(evalState)}
                  label={formatScore(evalState)}
                />
              )}
              <div ref={boardWrapRef} className="play-landing-board" style={{ flex: 1, position: 'relative' }}>
                <Chessboard
                  {...boardStyleProps}
                  id="opening-viewer-board"
                  position={currentFen}
                  boardOrientation={practiceColor === 'b' ? 'black' : 'white'}
                  arePiecesDraggable={true}
                  onPieceDrop={handleBoardDrop}
                  animationDuration={animationDuration}
                  customArrows={boardArrows}
                  customSquareStyles={boardSquareStyles}
                />
                <BoardEffectOverlays
                  orientation={practiceColor === 'b' ? 'black' : 'white'}
                  checkSquare={openingCheckSquare}
                  captured={captured}
                  promotion={promotion}
                  illegalFlash={illegalFlash}
                />
              </div>
            </div>

            {!practiceMode && nextMoveInfo && (
              <div
                className="card"
                role="status"
                aria-live="polite"
                style={{
                  padding: '0.65rem 0.9rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  borderColor: 'var(--accent)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ display: 'grid', gap: '0.15rem' }}>
                  <span>
                    <strong style={{ color: 'var(--accent)' }}>
                      {nextMoveInfo.instruction}
                    </strong>{' '}
                    <span style={{ color: 'var(--text-muted)', fontSize: '0.84rem' }}>
                      ({nextMoveInfo.moveNumber}.{nextMoveInfo.side === 'Black' ? '..' : ''} {nextMoveInfo.san})
                    </span>
                  </span>
                  {nextMoveInfo.reason && (
                    <span style={{ color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                      {nextMoveInfo.reason}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                  onClick={() => {
                    setAutoplay(false);
                    setPly((p) => Math.min(maxPly, p + 1));
                  }}
                >
                  Play move
                </button>
              </div>
            )}

            {practiceMode && opponentNote && (
              <div
                className="card"
                style={{
                  padding: '0.5rem 0.85rem',
                  fontSize: '0.86rem',
                  color: 'var(--text-secondary)',
                }}
              >
                <strong style={{ color: 'var(--text-primary)' }}>Opponent:</strong> {opponentNote}
              </div>
            )}

            {practiceMode && !practiceDone && nextMoveInfo && (
              <div
                className="card"
                style={{
                  padding: '0.6rem 0.85rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                  borderColor: isLearnMode || showPracticeHint ? 'var(--accent)' : undefined,
                }}
              >
                <div style={{ display: 'grid', gap: '0.15rem', fontSize: '0.9rem' }}>
                  {isLearnMode || showPracticeHint ? (
                    <>
                      <span>
                        <strong style={{ color: 'var(--accent)' }}>
                          {nextMoveInfo.instruction}
                        </strong>{' '}
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                          ({nextMoveInfo.san})
                        </span>
                      </span>
                      {nextMoveInfo.reason && (
                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                          {nextMoveInfo.reason}
                        </span>
                      )}
                    </>
                  ) : (
                    <span style={{ color: 'var(--text-secondary)' }}>
                      Move {nextMoveInfo.moveNumber} — {nextMoveInfo.side} to play. Try to recall the opening move!
                    </span>
                  )}
                </div>
                {!isLearnMode && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                    onClick={() => setShowPracticeHint((v) => !v)}
                  >
                    {showPracticeHint ? 'Hide hint' : 'Show hint'}
                  </button>
                )}
              </div>
            )}

            {courseMode && variations.length > 0 && (
              <div
                className="card"
                role="status"
                aria-live="polite"
                style={{
                  padding: '0.6rem 0.85rem',
                  display: 'grid',
                  gap: '0.45rem',
                  borderColor: 'var(--accent)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <strong>
                    Variation {Math.min(courseIdx + 1, variations.length)} of {variations.length}
                    {coursePaused ? ' (Paused)' : ''}
                  </strong>
                  <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    {selectedOpening?.eco} · {selectedOpening?.name}
                  </span>
                </div>
                <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-input)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.round(((courseComplete ? variations.length : courseIdx + (practiceDone ? 1 : 0)) / variations.length) * 100)}%`,
                      height: '100%',
                      background: 'var(--accent)',
                      transition: 'width 0.25s ease',
                    }}
                  />
                </div>
                {courseSkippedCount > 0 && !courseComplete && (
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Skipped {courseSkippedCount} already-learned move{courseSkippedCount === 1 ? '' : 's'} — starting where this line differs.
                  </span>
                )}
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                    onClick={handleToggleCoursePause}
                  >
                    {coursePaused ? 'Resume' : 'Pause'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                    disabled={courseComplete}
                    onClick={handleSkipVariation}
                  >
                    Skip
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '0.25rem 0.65rem', fontSize: '0.82rem' }}
                    onClick={handleRestartCourse}
                  >
                    Restart
                  </button>
                </div>
              </div>
            )}

            {practiceMode && practiceFeedback && (
              <div
                role={practiceFeedbackType === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={`alert ${practiceFeedbackType === 'error' ? 'alert-error' : 'alert-success'}`}
                style={{
                  margin: 0,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontWeight: 700 }}>{practiceFeedback}</span>
                {practiceDone && !courseMode && (
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-secondary" onClick={() => startPractice(selectedOpening, practiceColor, practiceStyle)}>
                      Practice again
                    </button>
                    {variations.length > 1 && (
                      <button type="button" className="btn btn-primary" onClick={handleNextLine}>
                        Next line
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', justifyContent: 'center' }}>
              {!practiceMode && (
                <>
                  <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly(0); }}>Start</button>
                  <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly((p) => Math.max(0, p - 1)); }}>Back</button>
                  <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly((p) => Math.min(maxPly, p + 1)); }}>Next</button>
                  <button type="button" className="btn btn-secondary" onClick={() => { setAutoplay(false); setPly(maxPly); }}>End</button>
                  <button type="button" className={`btn ${autoplay ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setAutoplay((a) => !a)}>
                    {autoplay ? 'Pause' : 'Autoplay'}
                  </button>
                  <button type="button" className={`btn ${evalOn ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setEvalOn((v) => !v)}>
                    Eval {evalOn ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleShowBestMove}
                  >
                    Show best move
                  </button>
                </>
              )}
              {tryFen && !practiceMode && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setTryFen(null);
                    setBestMoveArrow([]);
                    setBestLine('');
                  }}
                >
                  Return to game
                </button>
              )}
            </div>
          </div>

          <aside className="card play-panel" style={{ maxHeight: 620, overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong>{selectedFamily}</strong>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                onClick={() => {
                  stopPractice();
                  setSelectedFamily('');
                }}
              >
                All Families
              </button>
            </div>

            <select
              value={selectedOpening?.id || ''}
              onChange={(e) => {
                const found = variations.find((v) => String(v.id) === e.target.value);
                if (found) {
                  stopPractice();
                  setSelectedOpening(found);
                  setPly(0);
                  setAutoplay(false);
                  setTryFen(null);
                }
              }}
            >
              {variations.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.eco} · {v.name}
                </option>
              ))}
            </select>

            <div style={{ display: 'grid', gap: '0.45rem' }}>
              <div style={{ display: 'flex', gap: '0.4rem' }}>
                <button
                  type="button"
                  className={`btn ${practiceMode ? 'btn-secondary' : 'btn-primary'}`}
                  style={{ flex: 1 }}
                  disabled={!selectedOpening}
                  onClick={() => (practiceMode ? stopPractice() : startPractice(selectedOpening, practiceColor, practiceStyle))}
                >
                  {practiceMode ? 'Stop practicing' : 'Practice this opening'}
                </button>
                <select
                  aria-label="Practice side"
                  value={practiceColor}
                  onChange={(e) => {
                    const nextSide = e.target.value;
                    setPracticeColor(nextSide);
                    if (courseMode) {
                      startCourse(0, nextSide);
                    } else if (practiceMode) {
                      startPractice(selectedOpening, nextSide, practiceStyle);
                    }
                  }}
                >
                  <option value="w">White</option>
                  <option value="b">Black</option>
                </select>
              </div>
              {variations.length > 0 && !courseMode && (
                <div style={{ display: 'grid', gap: '0.35rem' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ width: '100%' }}
                    onClick={() => {
                      if (savedCourse && !savedCourse.completed && savedCourse.courseIdx > 0) {
                        startCourse(savedCourse.courseIdx, practiceColor);
                      } else {
                        startCourse(0, practiceColor);
                      }
                    }}
                  >
                    {savedCourse && !savedCourse.completed && savedCourse.courseIdx > 0
                      ? `Continue (${savedCourse.courseIdx + 1} of ${variations.length})`
                      : 'Learn all variations'}
                  </button>
                  {savedCourse && savedCourse.courseIdx > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ width: '100%', padding: '0.3rem 0.6rem', fontSize: '0.82rem' }}
                      onClick={handleRestartCourse}
                    >
                      Restart from Variation 1
                    </button>
                  )}
                </div>
              )}
              <div className="play-tabs" style={{ gridTemplateColumns: '1fr 1fr' }} role="group" aria-label="Practice mode">
                <button
                  type="button"
                  className={`play-tab ${practiceStyle === 'learn' ? 'active' : ''}`}
                  onClick={() => {
                    setPracticeStyle('learn');
                    setShowPracticeHint(false);
                  }}
                >
                  Learn
                </button>
                <button
                  type="button"
                  className={`play-tab ${practiceStyle === 'test' ? 'active' : ''}`}
                  onClick={() => {
                    setPracticeStyle('test');
                    setShowPracticeHint(false);
                  }}
                >
                  Test me
                </button>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%' }}
                onClick={handlePlayWithCoach}
              >
                Play from here with Coach
              </button>
            </div>

            {!practiceMode && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                {sans.map((san, i) => (
                  <button
                    key={`${i}-${san}`}
                    type="button"
                    className={`btn ${ply === i + 1 ? 'btn-primary' : 'btn-secondary'}`}
                    style={{ padding: '0.2rem 0.45rem', fontSize: '0.82rem' }}
                    onClick={() => {
                      setAutoplay(false);
                      setPly(i + 1);
                    }}
                  >
                    {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                    {san}
                  </button>
                ))}
              </div>
            )}

            {practiceMode && (
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Progress: <strong>{Math.min(ply, maxPly)} / {maxPly}</strong> moves played
              </div>
            )}

            {bestLine && !practiceMode && (
              <div className="speech-bubble" style={{ fontSize: '0.82rem' }}>
                Best line: <strong>{bestLine}</strong>
              </div>
            )}

            {!practiceMode && branches.length > 0 && (
              <div style={{ display: 'grid', gap: '0.35rem', borderTop: '1px solid var(--border)', paddingTop: '0.6rem' }}>
                <strong style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Named Branches</strong>
                {branches.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    className="btn btn-secondary"
                    style={{ justifyContent: 'flex-start', padding: '0.35rem 0.55rem', fontSize: '0.8rem' }}
                    onClick={() => {
                      setSelectedOpening(b);
                      setPly(0);
                      setAutoplay(false);
                      setTryFen(null);
                    }}
                  >
                    {b.eco} · {b.name}
                  </button>
                ))}
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
