import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { GameOverModal } from '../components/chess/GameOverModal.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { CoachAvatar } from '../components/CoachAvatar.jsx';
import { createStockfishEngine } from '../engine/stockfish.js';
import { useChessSounds } from '../hooks/useChessSounds.js';
import { usePostGameReview } from '../hooks/usePostGameReview.js';
import { speakCoachLine, stopCoachSpeech } from '../utils/coachSpeech.js';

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

export function PlayCoachPage() {
  const navigate = useNavigate();
  const { preferences, user } = useAuth();
  const { playSound, playMoveSound } = useChessSounds();
  const voicePref = preferences?.coach_voice !== undefined ? Boolean(preferences.coach_voice) : true;

  const [coaches, setCoaches] = useState([]);
  const [lines, setLines] = useState([]);
  const [bots, setBots] = useState([]);
  const [level, setLevel] = useState('beginner');
  const [colorChoice, setColorChoice] = useState('white');
  const [muted, setMuted] = useState(false);

  const [activeGame, setActiveGame] = useState(null);
  const [moves, setMoves] = useState([]);
  const [viewPly, setViewPly] = useState(0);
  const [orientation, setOrientation] = useState('white');
  const [gameOver, setGameOver] = useState(null);
  const [modalDismissed, setModalDismissed] = useState(false);
  const [botThinking, setBotThinking] = useState(false);
  const [error, setError] = useState('');

  const [reactionText, setReactionText] = useState('');
  const [mood, setMood] = useState('neutral');
  const lastLineIdsRef = useRef([]);
  const engineRef = useRef(null);

  const postGameReview = usePostGameReview({
    gameId: activeGame?.id || null,
    initialFen: activeGame?.initial_fen || undefined,
    moves,
    gameOver,
    variant: 'standard',
    playerColor: activeGame?.human_color || 'w',
    canSave: Boolean(user && activeGame?.id),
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

  const react = useCallback(
    async (event, nextMood = 'neutral') => {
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

      if (voicePref && !muted) {
        await speakCoachLine({
          text: chosen.text,
          voiceId: selectedCoach.voice_id || 'af_heart',
          pitch: selectedCoach.voice_pitch ?? 1,
          rate: selectedCoach.voice_rate ?? 1,
          maxMs: 4000,
        });
      }
    },
    [lines, level, selectedCoach, voicePref, muted]
  );

  const requestBotReply = useCallback(
    async (gameObj, fen) => {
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

  const startGame = async () => {
    setError('');
    const botId = bots[0]?.id || 1;
    try {
      const data = await apiFetch('/api/games/bot', {
        method: 'POST',
        body: JSON.stringify({ bot_id: botId, color: colorChoice }),
      });
      setActiveGame(data.game);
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
      return { fen: 'start', turn: 'w', isLiveView: true };
    }
    const fen = viewPly === 0 ? activeGame.initial_fen : moves[viewPly - 1]?.fen || activeGame.initial_fen;
    const chess = new Chess(fen);
    return { fen, turn: chess.turn(), isLiveView: viewPly === moves.length };
  }, [activeGame, moves, viewPly]);

  const handleHumanMove = async (from, to, promotion) => {
    if (!activeGame || gameOver || botThinking || !derived.isLiveView) return false;
    if (derived.turn !== activeGame.human_color) return false;

    try {
      let beforeEval = null;
      if (engineRef.current) {
        const bRes = await engineRef.current.evaluate({ fen: derived.fen, depth: 8, movetime: 350, multiPv: 1 });
        beforeEval = bRes?.lines?.[0] || null;
      }

      const res = await apiFetch(`/api/games/${activeGame.id}/bot-move`, {
        method: 'POST',
        body: JSON.stringify({ from, to, promotion }),
      });
      setMoves((prev) => [
        ...prev,
        { ply: res.move.ply, san: res.move.san, uci: res.move.uci, fen: res.fen },
      ]);
      setViewPly(res.move.ply);

      playMoveSound(res.move, { gameOver: Boolean(res.gameOver) });
      if (res.gameOver) {
        setGameOver({ result: res.gameOver.result, reason: res.gameOver.termination });
        await react('end', 'happy');
      } else {
        let judgeEvent = 'good';
        let judgeMood = 'happy';
        if (res.move.san?.includes('+')) {
          judgeEvent = 'check';
        }

        if (engineRef.current && beforeEval) {
          const aRes = await engineRef.current.evaluate({ fen: res.fen, depth: 8, movetime: 350, multiPv: 1 });
          const afterLine = aRes?.lines?.[0] || null;
          const isBest = beforeEval.pv?.[0] === res.move.uci;
          const toCp = (l, sign = 1) => {
            if (!l) return 0;
            if (l.mate != null) return (l.mate > 0 ? 10000 : -10000) * sign;
            return (l.cp ?? 0) * sign;
          };
          const loss = toCp(beforeEval, 1) - toCp(afterLine, -1);
          if (loss >= 300) {
            judgeEvent = 'blunder';
            judgeMood = 'shocked';
          } else if (loss >= 100) {
            judgeEvent = 'mistake';
            judgeMood = 'shocked';
          } else if (isBest) {
            judgeEvent = 'great';
            judgeMood = 'happy';
          }
        }

        await react(judgeEvent, judgeMood);
        requestBotReply(activeGame, res.fen);
      }
      return true;
    } catch (err) {
      setError(err.message || 'Illegal move.');
      return false;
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
          <label htmlFor="coach-level">Level</label>
          <select id="coach-level" value={level} onChange={(e) => setLevel(e.target.value)}>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="high">High</option>
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="coach-color">Colour</label>
          <select id="coach-color" value={colorChoice} onChange={(e) => setColorChoice(e.target.value)}>
            <option value="white">White</option>
            <option value="black">Black</option>
            <option value="random">Random</option>
          </select>
        </div>

        <button type="button" className="btn btn-primary" onClick={startGame}>
          Start Coach Game
        </button>
      </div>
    );
  }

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
          <GameBoard
            fen={derived.fen}
            turn={derived.turn}
            orientation={orientation}
            readOnly={Boolean(gameOver) || botThinking || !derived.isLiveView || derived.turn !== activeGame.human_color}
            preferences={preferences}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromoMove}
            onMove={handleHumanMove}
          />
        </div>

        <div className="grid" style={{ gap: '1rem' }}>
          <div className="card" style={{ padding: '0.75rem 1rem' }}>
            <strong>Coach {selectedCoach.name}</strong> · <span style={{ textTransform: 'capitalize' }}>{level}</span>
            {botThinking && <span style={{ marginLeft: '0.5rem', color: 'var(--text-muted)' }}>Thinking...</span>}
          </div>
          <MoveList history={moves} viewPly={viewPly} onSelectPly={setViewPly} />
          <button type="button" className="btn btn-secondary" onClick={() => setActiveGame(null)}>
            New Coach Game
          </button>
        </div>
      </div>

      {!modalDismissed && gameOver && (
        <GameOverModal
          gameOver={gameOver}
          counts={postGameReview.counts}
          partialCounts={postGameReview.partialCounts}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onNewGame={() => setActiveGame(null)}
          onRematch={startGame}
          onReview={() => navigate(`/game/${activeGame.id}/review`)}
          onClose={() => setModalDismissed(true)}
        />
      )}
    </div>
  );
}
