import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { GameOverModal } from '../components/chess/GameOverModal.jsx';
import { CheckmateReviewPanel } from '../components/chess/CheckmateReviewPanel.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { CoachAvatar } from '../components/CoachAvatar.jsx';
import { createStockfishEngine } from '../engine/stockfish.js';
import { findCheckSquare } from '../hooks/useChessGame.js';
import { useChessSounds } from '../hooks/useChessSounds.js';
import { useCheckmateSequence } from '../hooks/useCheckmateSequence.js';
import { usePostGameReview } from '../hooks/usePostGameReview.js';
import { findOpening } from '../utils/analysisHelpers.js';
import { reviewCoachMove } from '../utils/coachReview.js';
import { speakCoachLine, stopCoachSpeech } from '../utils/coachSpeech.js';

const DEFAULT_START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const LEVEL_ELO = {
  beginner: 400,
  intermediate: 1500,
  high: 2200,
};

function getCoachEngineConfig(elo) {
  if (elo <= 600) return { skill: 0, depth: 1, movetime: 250, randomChance: 0.35 };
  if (elo <= 1600) return { skill: 10, depth: 6, movetime: 600, randomChance: 0 };
  return { skill: 18, depth: 10, movetime: 1000, randomChance: 0 };
}

function detectGameOver(chess) {
  if (chess.isCheckmate()) {
    return {
      result: chess.turn() === 'w' ? '0-1' : '1-0',
      reason: 'checkmate',
    };
  }
  if (chess.isStalemate()) return { result: '1/2-1/2', reason: 'stalemate' };
  if (chess.isThreefoldRepetition()) return { result: '1/2-1/2', reason: 'threefold_repetition' };
  if (chess.isInsufficientMaterial()) return { result: '1/2-1/2', reason: 'insufficient_material' };
  if (chess.isDraw()) return { result: '1/2-1/2', reason: 'fifty_move' };
  return null;
}

const VERDICT_COLORS = {
  best: '#81b64c',
  good: '#579c48',
  inaccuracy: '#a87916',
  mistake: '#b76821',
  blunder: '#e05a47',
};

export function PlayCoachPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { preferences, user } = useAuth();
  const { playSound, playMoveSound } = useChessSounds();
  const voicePref = preferences?.coach_voice !== undefined ? Boolean(preferences.coach_voice) : true;

  const [coaches, setCoaches] = useState([]);
  const [lines, setLines] = useState([]);
  const [bots, setBots] = useState([]);
  const [level, setLevel] = useState('beginner');
  const [practiceModeChoice, setPracticeModeChoice] = useState('coach'); // 'coach' | 'both'
  const [colorChoice, setColorChoice] = useState(() => {
    const paramColor = searchParams.get('color');
    return paramColor === 'black' || paramColor === 'white' ? paramColor : 'white';
  });
  const [muted, setMuted] = useState(false);

  const [activeGame, setActiveGame] = useState(null);
  const [moves, setMoves] = useState([]);
  const [viewPly, setViewPly] = useState(0);
  const [orientation, setOrientation] = useState('white');
  const [gameOver, setGameOver] = useState(null);
  const [modalDismissed, setModalDismissed] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const [reviewingMove, setReviewingMove] = useState(false);
  const [hintSquare, setHintSquare] = useState(null);
  const [moveFeedback, setMoveFeedback] = useState(null);
  const [moveReviews, setMoveReviews] = useState([]);
  const [error, setError] = useState('');

  const [reactionText, setReactionText] = useState('');
  const [mood, setMood] = useState('neutral');
  const lastLineIdsRef = useRef([]);
  const engineRef = useRef(null);
  const isBothSides = Boolean(activeGame?.isPracticeBothSides);

  const postGameReview = usePostGameReview({
    gameId: activeGame?.id || null,
    initialFen: activeGame?.initial_fen || undefined,
    moves,
    gameOver,
    variant: 'standard',
    playerColor: activeGame?.human_color || 'w',
    canSave: Boolean(user && activeGame?.id && !isBothSides),
    depth: 10,
  });

  const selectedCoach = useMemo(() => {
    const id = preferences?.coach_id ?? 1;
    return coaches.find((c) => c.id === Number(id)) || coaches[0] || {
      id: 1,
      name: 'Pip',
      specialty: 'Basics',
      intro_quote: '',
      avatar_color: '#4a7c59',
      voice_pitch: 1.05,
      voice_rate: 0.92,
    };
  }, [coaches, preferences?.coach_id]);

  useEffect(() => {
    Promise.all([
      apiFetch('/api/users/coaches'),
      apiFetch('/api/bots'),
    ])
      .then(([cData, bData]) => {
        setCoaches(cData.coaches || []);
        const allBots = (bData.categories || []).flatMap((c) => c.bots || []);
        setBots(allBots);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedCoach?.id) return;
    apiFetch(`/api/users/coaches/${selectedCoach.id}/lines`)
      .then((d) => setLines(d.lines || []))
      .catch(() => {});
  }, [selectedCoach?.id]);

  useEffect(() => {
    engineRef.current = createStockfishEngine();
    return () => {
      if (engineRef.current) {
        engineRef.current.terminate();
        engineRef.current = null;
      }
      stopCoachSpeech();
    };
  }, []);

  const speakText = useCallback(
    async (text) => {
      if (!voicePref || muted || !text) return;
      await speakCoachLine({
        text,
        voiceId: selectedCoach.voice_id || 'af_heart',
        pitch: selectedCoach.voice_pitch ?? 1,
        rate: selectedCoach.voice_rate ?? 1,
        maxMs: 4000,
      });
    },
    [voicePref, muted, selectedCoach]
  );

  const react = useCallback(
    async (event, nextMood = 'neutral', customText = null) => {
      if (customText) {
        setReactionText(customText);
        setMood(nextMood);
        await speakText(customText);
        return;
      }
      const pool = lines.filter((l) => l.event === event && l.level === level);
      const fallback = lines.filter((l) => l.event === event);
      const candidates = pool.length > 0 ? pool : fallback;
      if (candidates.length === 0) return;

      const filtered = candidates.filter((c) => !lastLineIdsRef.current.includes(c.id));
      const pickFrom = filtered.length > 0 ? filtered : candidates;
      const chosen = pickFrom[Math.floor(Math.random() * pickFrom.length)];
      lastLineIdsRef.current = [...lastLineIdsRef.current.slice(-4), chosen.id];
      setReactionText(chosen.text);
      setMood(nextMood);
      await speakText(chosen.text);
    },
    [lines, level, speakText]
  );

  const requestBotReply = useCallback(
    async (gameObj, fen) => {
      if (gameObj?.isPracticeBothSides) return;
      setBotThinking(true);
      try {
        const cfg = getCoachEngineConfig(LEVEL_ELO[level] ?? 400);
        const chess = new Chess(fen);
        let uci = null;

        if (cfg.randomChance > 0 && Math.random() < cfg.randomChance) {
          const legal = chess.moves({ verbose: true });
          const pick = legal[Math.floor(Math.random() * legal.length)];
          if (pick) uci = `${pick.from}${pick.to}${pick.promotion || ''}`;
        }

        if (!uci && engineRef.current) {
          const res = await engineRef.current.evaluate({
            fen,
            depth: cfg.depth,
            movetime: cfg.movetime,
            multiPv: 1,
          });
          uci = res?.bestmove || null;
        }

        if (!uci) {
          const legal = chess.moves({ verbose: true });
          const pick = legal[Math.floor(Math.random() * legal.length)];
          if (pick) uci = `${pick.from}${pick.to}${pick.promotion || ''}`;
        }
        if (!uci) return;

        const data = await apiFetch(`/api/games/${gameObj.id}/bot-reply`, {
          method: 'POST',
          body: JSON.stringify({ uci }),
        });

        setMoves((prev) => [
          ...prev,
          { ply: data.move.ply, san: data.move.san, uci: data.move.uci, fen: data.fen },
        ]);
        setViewPly(data.move.ply);

        playMoveSound(data.move, { opponent: true, gameOver: Boolean(data.gameOver) });
        if (data.gameOver) {
          setGameOver({ result: data.gameOver.result, reason: data.gameOver.termination });
          await react('end', data.gameOver.result === '1/2-1/2' ? 'neutral' : 'happy');
        } else if (data.move.san?.includes('+')) {
          react('check', 'shocked');
        } else if (data.move.san?.includes('x')) {
          react('capture', 'neutral');
        } else {
          react('good', 'neutral');
        }
      } catch (err) {
        setError(err.message || 'Coach move failed.');
      } finally {
        setBotThinking(false);
      }
    },
    [level, react, playMoveSound]
  );

  const startBothSidesPractice = () => {
    setError('');
    setHintSquare(null);
    setMoveFeedback(null);
    setMoveReviews([]);
    setGameOver(null);
    setModalDismissed(false);
    setBotThinking(false);
    setReviewingMove(false);

    const paramFen = searchParams.get('fen');
    let startFen = DEFAULT_START_FEN;
    if (paramFen) {
      try {
        startFen = new Chess(paramFen).fen();
      } catch {
        startFen = DEFAULT_START_FEN;
      }
    }

    const practiceGame = {
      id: null,
      isPracticeBothSides: true,
      initial_fen: startFen,
      human_color: colorChoice === 'black' ? 'b' : 'w',
    };
    setActiveGame(practiceGame);
    setMoves([]);
    setViewPly(0);
    setOrientation(colorChoice === 'black' ? 'black' : 'white');
    playSound('start');
    const turnName = startFen.split(' ')[1] === 'b' ? 'Black' : 'White';
    const openingHint = searchParams.get('opening');
    const intro = openingHint
      ? `Practice both sides (${openingHint}). ${turnName} to move — I'll review every move for both colors.`
      : `Practice both sides! ${turnName} to move — I'll review every move for both colors without moving pieces.`;
    setReactionText(intro);
    setMood('happy');
  };

  const startGame = async (overrideMode = practiceModeChoice) => {
    if (overrideMode === 'both') {
      startBothSidesPractice();
      return;
    }

    setError('');
    setHintSquare(null);
    setMoveFeedback(null);
    setMoveReviews([]);
    const botId = bots[0]?.id || 1;
    try {
      const data = await apiFetch('/api/games/bot', {
        method: 'POST',
        body: JSON.stringify({ bot_id: botId, color: colorChoice }),
      });
      setActiveGame({ ...data.game, isPracticeBothSides: false });
      setMoves([]);
      setViewPly(0);
      setOrientation(data.game.human_color === 'b' ? 'black' : 'white');
      setGameOver(null);
      setModalDismissed(false);
      playSound('start');
      react('start', 'happy');

      if (data.game.human_color === 'b') {
        requestBotReply(data.game, data.game.initial_fen);
      }
    } catch (err) {
      setError(err.message || 'Failed to start coach game.');
    }
  };

  const derived = useMemo(() => {
    if (!activeGame) {
      return { fen: DEFAULT_START_FEN, turn: 'w', isLiveView: true, checkSquare: null };
    }
    const fen = viewPly === 0 ? activeGame.initial_fen : moves[viewPly - 1]?.fen || activeGame.initial_fen;
    const chess = new Chess(fen);
    return {
      fen,
      turn: chess.turn(),
      isLiveView: viewPly === moves.length,
      checkSquare: viewPly === moves.length ? findCheckSquare(chess) : null,
    };
  }, [activeGame, moves, viewPly]);

  const currentOpening = useMemo(
    () => findOpening(moves.slice(0, viewPly)),
    [moves, viewPly]
  );

  const checkmate = useCheckmateSequence({
    gameOver,
    fen: derived.fen,
    variant: 'standard',
  });

  const checkmateWinnerName = isBothSides
    ? gameOver?.result === '1-0'
      ? 'White'
      : 'Black'
    : gameOver?.result === '1-0'
      ? activeGame?.human_color === 'w'
        ? user?.display_name || user?.username || 'You'
        : `Coach ${selectedCoach.name}`
      : activeGame?.human_color === 'b'
        ? user?.display_name || user?.username || 'You'
        : `Coach ${selectedCoach.name}`;

  const evaluateAndExplainMove = useCallback(
    async (fenBefore, moveObj, fenAfter) => {
      if (!engineRef.current) return null;
      setReviewingMove(true);
      try {
        const bRes = await engineRef.current.evaluate({
          fen: fenBefore,
          depth: 8,
          movetime: 350,
          multiPv: 1,
        });
        const aRes = await engineRef.current.evaluate({
          fen: fenAfter,
          depth: 8,
          movetime: 350,
          multiPv: 1,
        });
        const review = reviewCoachMove({
          fenBefore,
          move: moveObj,
          beforeLine: bRes?.lines?.[0] || null,
          afterLine: aRes?.lines?.[0] || null,
          bestUci: bRes?.bestmove || null,
        });
        setMoveFeedback(review);
        setMoveReviews((prev) => [
          ...prev.filter((r) => r.ply !== moveObj.ply),
          { ply: moveObj.ply, ...review },
        ]);
        await react(review.verdict, review.mood, review.text);
        return review;
      } catch {
        return null;
      } finally {
        setReviewingMove(false);
      }
    },
    [react]
  );

  const handleBothSidesMove = async (from, to, promotion) => {
    if (!activeGame || gameOver || !derived.isLiveView || reviewingMove) return false;
    setError('');
    setHintSquare(null);
    const fenBefore = derived.fen;
    let chess;
    try {
      chess = new Chess(fenBefore);
    } catch {
      return false;
    }

    let moved;
    try {
      moved = chess.move({ from, to, ...(promotion ? { promotion } : {}) });
    } catch {
      return false;
    }
    if (!moved) return false;

    const ply = moves.length + 1;
    const fenAfter = chess.fen();
    const uci = `${moved.from}${moved.to}${moved.promotion || ''}`;
    const moveObj = { ply, san: moved.san, uci, fen: fenAfter };

    setMoves((prev) => [...prev, moveObj]);
    setViewPly(ply);

    const end = detectGameOver(chess);
    playMoveSound(moveObj, { gameOver: Boolean(end) });

    if (end) {
      setGameOver(end);
      setModalDismissed(false);
      if (end.reason === 'checkmate') {
        const winner = end.result === '1-0' ? 'White' : 'Black';
        await react('end', 'happy', `Checkmate! ${winner} wins.`);
      } else {
        await react('end', 'neutral', `Game over — draw by ${end.reason.replace(/_/g, ' ')}.`);
      }
      return true;
    }

    // Engine does NOT move any piece — only reviews the user's move for whichever side moved
    await evaluateAndExplainMove(fenBefore, moveObj, fenAfter);
    return true;
  };

  const handleHumanMove = async (from, to, promotion) => {
    if (!activeGame || gameOver || botThinking || !derived.isLiveView) return false;
    if (isBothSides) {
      return handleBothSidesMove(from, to, promotion);
    }
    if (derived.turn !== activeGame.human_color) return false;

    setHintSquare(null);
    setError('');
    const fenBefore = derived.fen;

    try {
      let beforeEval = null;
      let beforeBest = null;
      if (engineRef.current) {
        const bRes = await engineRef.current.evaluate({ fen: fenBefore, depth: 8, movetime: 350, multiPv: 1 });
        beforeEval = bRes?.lines?.[0] || null;
        beforeBest = bRes?.bestmove || null;
      }

      const res = await apiFetch(`/api/games/${activeGame.id}/bot-move`, {
        method: 'POST',
        body: JSON.stringify({ from, to, promotion }),
      });
      const moveObj = { ply: res.move.ply, san: res.move.san, uci: res.move.uci, fen: res.fen };
      setMoves((prev) => [...prev, moveObj]);
      setViewPly(res.move.ply);

      playMoveSound(res.move, { gameOver: Boolean(res.gameOver) });
      if (res.gameOver) {
        setGameOver({ result: res.gameOver.result, reason: res.gameOver.termination });
        await react('end', 'happy');
      } else {
        if (engineRef.current && beforeEval) {
          const aRes = await engineRef.current.evaluate({ fen: res.fen, depth: 8, movetime: 350, multiPv: 1 });
          const review = reviewCoachMove({
            fenBefore,
            move: moveObj,
            beforeLine: beforeEval,
            afterLine: aRes?.lines?.[0] || null,
            bestUci: beforeBest,
          });
          setMoveFeedback(review);
          await react(review.verdict, review.mood, review.text);
        } else {
          await react(res.move.san?.includes('+') ? 'check' : 'good', 'happy');
        }
        requestBotReply(activeGame, res.fen);
      }
      return true;
    } catch (err) {
      setError(err.message || 'Illegal move.');
      return false;
    }
  };

  const handleHint = async () => {
    if (!activeGame || gameOver || botThinking || reviewingMove || !derived.isLiveView || !engineRef.current) return;
    setError('');
    try {
      const res = await engineRef.current.evaluate({ fen: derived.fen, depth: 8, movetime: 400, multiPv: 1 });
      if (res?.bestmove && res.bestmove.length >= 4) {
        setHintSquare(res.bestmove.slice(0, 2));
        const chess = new Chess(derived.fen);
        const m = chess.move({
          from: res.bestmove.slice(0, 2),
          to: res.bestmove.slice(2, 4),
          promotion: res.bestmove.slice(4) || undefined,
        });
        if (m) {
          setReactionText(`Hint for ${derived.turn === 'w' ? 'White' : 'Black'}: consider ${m.san} (${m.from} → ${m.to}).`);
          setMood('neutral');
        }
      }
    } catch {
      // ignore
    }
  };

  const handleUndo = async () => {
    if (!activeGame || moves.length === 0 || botThinking || reviewingMove) return;
    setError('');
    setHintSquare(null);
    setGameOver(null);
    setModalDismissed(false);

    if (isBothSides) {
      const nextMoves = moves.slice(0, -1);
      setMoves(nextMoves);
      setViewPly(nextMoves.length);
      setMoveReviews((prev) => prev.filter((r) => r.ply <= nextMoves.length));
      setMoveFeedback(null);
      const nextTurn = (nextMoves.length === 0 ? activeGame.initial_fen : nextMoves[nextMoves.length - 1].fen).split(' ')[1] === 'b' ? 'Black' : 'White';
      setReactionText(`Undid last move. ${nextTurn} to move.`);
      return;
    }

    if (gameOver) return;
    try {
      const data = await apiFetch(`/api/games/${activeGame.id}/bot-undo`, { method: 'POST' });
      const nextMoves = (data.moves || []).map((m) => ({
        ply: m.ply,
        san: m.san,
        uci: m.uci,
        fen: m.fen_after || m.fen,
      }));
      setMoves(nextMoves);
      setViewPly(nextMoves.length);
      setMoveFeedback(null);
    } catch (err) {
      setError(err.message || 'Undo failed.');
    }
  };

  const getLegalTargets = (sq) => {
    if (!activeGame) return [];
    const chess = new Chess(derived.fen);
    return chess.moves({ square: sq, verbose: true }).map((m) => ({
      square: m.to,
      isCapture: Boolean(m.captured),
    }));
  };

  const isPromoMove = (from, to) => {
    if (!activeGame) return false;
    const chess = new Chess(derived.fen);
    const p = chess.get(from);
    if (!p || p.type !== 'p') return false;
    return (p.color === 'w' && to[1] === '8') || (p.color === 'b' && to[1] === '1');
  };

  if (!activeGame) {
    return (
      <div className="card" style={{ maxWidth: 520, margin: '2rem auto', display: 'grid', gap: '1rem' }}>
        <h1 style={{ margin: 0 }}>Play Coach</h1>
        {error && <div className="alert alert-error">{error}</div>}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', padding: '0.75rem', background: 'var(--bg-surface-2)', borderRadius: 'var(--radius)' }}>
          <CoachAvatar color={selectedCoach.avatar_color} name={selectedCoach.name} mood="happy" size={60} />
          <div style={{ flex: 1 }}>
            <strong>{selectedCoach.name}</strong>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{selectedCoach.specialty}</div>
          </div>
          <Link to="/settings" className="btn btn-secondary">Change coach</Link>
        </div>

        <div className="form-group">
          <label htmlFor="coach-mode">Mode</label>
          <select
            id="coach-mode"
            value={practiceModeChoice}
            onChange={(e) => setPracticeModeChoice(e.target.value)}
          >
            <option value="coach">Play vs Coach</option>
            <option value="both">Practice both sides (no rating/stats)</option>
          </select>
        </div>

        {practiceModeChoice === 'coach' && (
          <div className="form-group">
            <label htmlFor="coach-level">Level</label>
            <select id="coach-level" value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="high">High</option>
            </select>
          </div>
        )}

        <div className="form-group">
          <label htmlFor="coach-color">{practiceModeChoice === 'both' ? 'Board orientation' : 'Colour'}</label>
          <select id="coach-color" value={colorChoice} onChange={(e) => setColorChoice(e.target.value)}>
            <option value="white">White</option>
            <option value="black">Black</option>
            {practiceModeChoice === 'coach' && <option value="random">Random</option>}
          </select>
        </div>

        {practiceModeChoice === 'both' && (
          <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
            Move both White and Black yourself. The engine will never move pieces for you and will review every move. Ratings and stats are not affected.
          </p>
        )}

        <button type="button" className="btn btn-primary" onClick={() => startGame(practiceModeChoice)}>
          {practiceModeChoice === 'both' ? 'Start Both-Sides Practice' : 'Start Coach Game'}
        </button>
      </div>
    );
  }

  const turnLabel = derived.turn === 'w' ? 'White to move' : 'Black to move';
  const canMoveOnBoard = isBothSides
    ? !gameOver && !reviewingMove && derived.isLiveView
    : !gameOver && !botThinking && derived.isLiveView && derived.turn === activeGame.human_color;

  return (
    <div style={{ display: 'grid', gap: '1rem' }}>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
        <CoachAvatar color={selectedCoach.avatar_color} name={selectedCoach.name} mood={mood} size={76} />
        <div style={{ flex: 1, minWidth: 200, background: '#fff', color: '#1e1e1e', padding: '0.65rem 0.9rem', borderRadius: 10 }}>
          <strong>{selectedCoach.name}:</strong> {reactionText || '...'}
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            const next = !muted;
            setMuted(next);
            if (next && typeof window !== 'undefined' && window.speechSynthesis) {
              window.speechSynthesis.cancel();
            }
          }}
        >
          {muted ? '🔇 Muted' : '🔊 Voice'}
        </button>
      </div>

      <div className="board-layout">
        <div className="grid" style={{ gap: '0.65rem' }}>
          <div
            className="card"
            role="status"
            aria-live="polite"
            style={{
              padding: '0.5rem 0.85rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <strong>{gameOver ? 'Game Over' : turnLabel}</strong>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {currentOpening ? `${currentOpening.eco} · ${currentOpening.name}` : isBothSides ? 'Practice · Unrated' : `Coach ${selectedCoach.name}`}
            </span>
          </div>

          <GameBoard
            fen={derived.fen}
            turn={derived.turn}
            orientation={orientation}
            checkSquare={derived.checkSquare}
            hintSquare={hintSquare}
            checkmateOverlay={{
              active: checkmate.isAnimating,
              square: checkmate.matedKingSquare,
              color: checkmate.matedColor,
              winnerName: checkmateWinnerName,
            }}
            readOnly={!canMoveOnBoard}
            preferences={preferences}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromoMove}
            onMove={handleHumanMove}
          />
        </div>

        <div className="grid" style={{ gap: '1rem' }}>
          <div className="card" style={{ padding: '0.75rem 1rem' }}>
            <strong>Coach {selectedCoach.name}</strong> ·{' '}
            <span>{isBothSides ? 'Practice both sides (unrated)' : <span style={{ textTransform: 'capitalize' }}>{level}</span>}</span>
            {(botThinking || reviewingMove) && (
              <span style={{ marginLeft: '0.5rem', color: 'var(--text-muted)' }}>
                {reviewingMove ? 'Reviewing move...' : 'Thinking...'}
              </span>
            )}
          </div>

          {moveFeedback && (
            <div
              className="card"
              role="status"
              style={{
                padding: '0.65rem 0.85rem',
                borderColor: VERDICT_COLORS[moveFeedback.verdict] || 'var(--border)',
                fontSize: '0.88rem',
              }}
            >
              <strong style={{ color: VERDICT_COLORS[moveFeedback.verdict] || 'var(--text-primary)', textTransform: 'capitalize' }}>
                {moveFeedback.sideLabel}: {moveFeedback.verdict}
              </strong>
              <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>
                {moveFeedback.text}
              </p>
            </div>
          )}

          <MoveList history={moves} viewPly={viewPly} onSelectPly={setViewPly} />

          {isBothSides && moveReviews.length > 0 && (
            <div className="card" style={{ maxHeight: 190, overflowY: 'auto', padding: '0.65rem 0.85rem' }}>
              <strong style={{ fontSize: '0.85rem' }}>Move Reviews (Both Sides)</strong>
              <div style={{ display: 'grid', gap: '0.35rem', marginTop: '0.45rem', fontSize: '0.82rem' }}>
                {moveReviews.slice(-6).reverse().map((r) => (
                  <div key={r.ply} style={{ color: 'var(--text-secondary)' }}>
                    <strong style={{ color: VERDICT_COLORS[r.verdict] || 'var(--text-primary)', textTransform: 'capitalize' }}>
                      {Math.ceil(r.ply / 2)}.{r.side === 'b' ? '..' : ''} {r.san} ({r.verdict})
                    </strong>
                    {r.betterSan ? ` — better: ${r.betterSan}` : ''}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            >
              Flip board
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!canMoveOnBoard}
              onClick={handleHint}
            >
              Hint
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={moves.length === 0 || botThinking || reviewingMove || (!isBothSides && Boolean(gameOver))}
              onClick={handleUndo}
            >
              Undo
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setActiveGame(null)}>
              New Coach Game
            </button>
          </div>
        </div>
      </div>

      {checkmate.showReview && (
        <CheckmateReviewPanel
          result={gameOver?.result}
          userColor={isBothSides ? null : (activeGame?.human_color || null)}
          winnerName={checkmateWinnerName}
          accuracies={postGameReview.accuracies}
          countsBySide={postGameReview.countsBySide}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onRetry={postGameReview.retry}
          onNewGame={() => setActiveGame(null)}
          onRematch={() => startGame(isBothSides ? 'both' : 'coach')}
          rematchLabel={isBothSides ? 'Restart Practice' : 'Rematch'}
          onReview={() => {
            if (activeGame?.id && !isBothSides) {
              navigate(`/game/${activeGame.id}/review`, {
                state: { review: postGameReview.review || null },
              });
            } else {
              navigate('/game/local/review', {
                state: {
                  review: postGameReview.review || null,
                  game: {
                    id: 'Practice',
                    initial_fen: activeGame?.initial_fen || DEFAULT_START_FEN,
                    moves: moves.map((m) => ({ ...m, fen_after: m.fen_after || m.fen })),
                    white_user_id: null,
                    black_user_id: null,
                  },
                },
              });
            }
          }}
          onClose={checkmate.dismissReview}
        />
      )}

      {!checkmate.isCheckmate && !modalDismissed && gameOver && (
        <GameOverModal
          gameOver={gameOver}
          counts={postGameReview.counts}
          partialCounts={postGameReview.partialCounts}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onNewGame={() => setActiveGame(null)}
          onRematch={() => startGame(isBothSides ? 'both' : 'coach')}
          rematchLabel={isBothSides ? 'Restart Practice' : 'Rematch'}
          onReview={activeGame?.id ? () => navigate(`/game/${activeGame.id}/review`) : null}
          onClose={() => setModalDismissed(true)}
        />
      )}
    </div>
  );
}
