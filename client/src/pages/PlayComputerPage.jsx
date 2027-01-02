import { useBoardStyleProps } from '../hooks/useBoardStyleProps.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import Avatar from '../components/Avatar.jsx';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { GameClock } from '../components/chess/GameClock.jsx';
import { GameOverModal } from '../components/chess/GameOverModal.jsx';
import { CheckmateReviewPanel } from '../components/chess/CheckmateReviewPanel.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { PlayerCard } from '../components/chess/PlayerCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { createStockfishEngine } from '../engine/stockfish.js';
import { computeCapturedAndMaterial, findCheckSquare } from '../hooks/useChessGame.js';
import { useChessSounds } from '../hooks/useChessSounds.js';
import { useCheckmateSequence } from '../hooks/useCheckmateSequence.js';
import { usePostGameReview } from '../hooks/usePostGameReview.js';
import { validatePremove } from '../utils/gameplayPrefs.js';

function BotAvatar({ name, elo }) {
  const hue = (elo * 37) % 360;
  return (
    <svg
      width="36"
      height="36"
      viewBox="0 0 36 36"
      aria-hidden="true"
      style={{ flexShrink: 0, borderRadius: '50%' }}
    >
      <circle cx="18" cy="18" r="18" fill={`hsl(${hue}, 45%, 28%)`} />
      <text
        x="18"
        y="23"
        textAnchor="middle"
        fill="#f3f1ed"
        fontSize="15"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
      >
        {(name || 'B')[0]}
      </text>
    </svg>
  );
}

function getBotEngineConfig(elo) {
  if (elo <= 400) return { skillLevel: 0, limitStrength: false, depth: 1, delayMs: 350 };
  if (elo <= 500) return { skillLevel: 1, limitStrength: false, depth: 1, delayMs: 375 };
  if (elo <= 800) return { skillLevel: 2, limitStrength: false, depth: 2, delayMs: 400 };
  if (elo <= 900) return { skillLevel: 3, limitStrength: false, depth: 3, delayMs: 425 };
  if (elo < 1300) return { skillLevel: 5, limitStrength: false, depth: 4, delayMs: 450 };
  if (elo < 1650) return { skillLevel: null, limitStrength: true, uciElo: elo, depth: 6, delayMs: 500 };
  if (elo < 2000) return { skillLevel: null, limitStrength: true, uciElo: elo, depth: 8, delayMs: 550 };
  return { skillLevel: null, limitStrength: true, uciElo: elo, depth: 10, delayMs: 600 };
}

export function PlayComputerPage() {
  const boardStyleProps = useBoardStyleProps();
  const { user, preferences } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isCoachMode = searchParams.get('mode') === 'coach';
  const [coachLevel, setCoachLevel] = useState('Balanced');
  const [openGroups, setOpenGroups] = useState({});
  const { playSound, playMoveSound } = useChessSounds();
  const engineRef = useRef(null);
  const sessionIdRef = useRef(0);

  const resetEngine = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.terminate();
      engineRef.current = null;
    }
    engineRef.current = createStockfishEngine();
    return engineRef.current;
  }, []);

  // Lobby state
  const [categories, setCategories] = useState([]);
  const [timeControls, setTimeControls] = useState([]);
  const [selectedBotId, setSelectedBotId] = useState(null);

  const selectedBot = useMemo(
    () => categories.flatMap((c) => c.bots || []).find((b) => b.id === selectedBotId) || null,
    [categories, selectedBotId]
  );
  const [colorChoice, setColorChoice] = useState('white'); // white | black | random
  const [selectedTcId, setSelectedTcId] = useState('');
  const [loadingLobby, setLoadingLobby] = useState(true);
  const [error, setError] = useState('');

  // Active game state
  const [activeGame, setActiveGame] = useState(null);
  const [activeBot, setActiveBot] = useState(null);
  const [moves, setMoves] = useState([]);
  const [viewPly, setViewPly] = useState(0);
  const [orientation, setOrientation] = useState('white');
  const [hintSquare, setHintSquare] = useState(null);
  const [premove, setPremove] = useState(null);
  const [botThinking, setBotThinking] = useState(false);
  const [botReaction, setBotReaction] = useState('');
  const [gameOver, setGameOver] = useState(null);
  const [modalDismissed, setModalDismissed] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);

  // Optional display-only timers
  const [whiteTimeMs, setWhiteTimeMs] = useState(600000);
  const [blackTimeMs, setBlackTimeMs] = useState(600000);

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

  useEffect(() => {
    resetEngine();
    return () => {
      sessionIdRef.current += 1;
      engineRef.current?.terminate();
      engineRef.current = null;
    };
  }, [resetEngine]);

  const loadLobby = useCallback(async (attempt = 0) => {
    setLoadingLobby(true);
    setError('');
    try {
      const [botData, tcData] = await Promise.all([
        apiFetch('/api/bots'),
        apiFetch('/api/challenges/time-controls'),
      ]);
      const cats = botData.categories || [];
      setCategories(cats);
      const firstBot = cats.flatMap((c) => c.bots)[0];
      if (firstBot) setSelectedBotId((prev) => prev || firstBot.id);
      const tcs = tcData.timeControls || [];
      setTimeControls(tcs);
      const rapid10 = tcs.find((t) => t.base_seconds === 600 && t.increment_seconds === 0);
      if (rapid10) setSelectedTcId((prev) => prev || String(rapid10.id));
      else if (tcs[0]) setSelectedTcId((prev) => prev || String(tcs[0].id));
    } catch (err) {
      const isTransient = err?.status === 502 || err?.status === 503 || err?.status === 504;
      if (isTransient && attempt < 1) {
        await new Promise((r) => setTimeout(r, 400));
        return loadLobby(attempt + 1);
      }
      if (isTransient) {
        setError('Cannot reach the game server (502). Make sure the backend server is running on port 4000, then click Retry.');
      } else {
        setError(err.message || 'Failed to load bots.');
      }
    } finally {
      setLoadingLobby(false);
    }
    return undefined;
  }, []);

  useEffect(() => {
    loadLobby();
  }, [loadLobby]);

  const derived = useMemo(() => {
    const chess = activeGame?.initial_fen ? new Chess(activeGame.initial_fen) : new Chess();
    const verboseHistory = [];
    let lastMove = null;
    for (let i = 0; i < moves.length && i < viewPly; i++) {
      try {
        const m = chess.move(moves[i].san);
        verboseHistory.push(m);
        lastMove = { from: m.from, to: m.to };
      } catch {
        break;
      }
    }
    const material = computeCapturedAndMaterial(verboseHistory);
    return {
      chess,
      fen: chess.fen(),
      turn: chess.turn(),
      lastMove,
      isLiveView: viewPly === moves.length,
      checkSquare: viewPly === moves.length ? findCheckSquare(chess) : null,
      ...material,
    };
  }, [activeGame, moves, viewPly]);

  const checkmate = useCheckmateSequence({
    gameOver,
    fen: derived.fen,
    variant: 'standard',
  });

  const checkmateWinnerName =
    gameOver?.result === '1-0'
      ? activeGame?.human_color === 'w'
        ? user?.display_name || user?.username || 'You'
        : activeBot?.name || 'Bot'
      : activeGame?.human_color === 'b'
        ? user?.display_name || user?.username || 'You'
        : activeBot?.name || 'Bot';

  // Client-side clock ticking with timeout enforcement
  useEffect(() => {
    if (!activeGame || gameOver || !selectedTcId) return undefined;
    let last = Date.now();
    const handleTimeout = (flaggedColor) => {
      const result = flaggedColor === 'w' ? '0-1' : '1-0';
      setGameOver({ result, reason: 'timeout' });
      setModalDismissed(false);
      playSound('end');
      apiFetch(`/api/games/${activeGame.id}/resign`, { method: 'POST' }).catch(() => {});
    };
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - last;
      last = now;
      if (derived.turn === 'w') {
        setWhiteTimeMs((t) => {
          const next = Math.max(0, t - delta);
          if (next === 0 && t > 0) handleTimeout('w');
          return next;
        });
      } else {
        setBlackTimeMs((t) => {
          const next = Math.max(0, t - delta);
          if (next === 0 && t > 0) handleTimeout('b');
          return next;
        });
      }
    }, 100);
    return () => clearInterval(id);
  }, [activeGame, gameOver, derived.turn, selectedTcId, playSound]);

  const requestBotReply = useCallback(
    async (gameObj, botObj, currentFen, sessionId = sessionIdRef.current) => {
      const engine = engineRef.current;
      if (!engine || sessionId !== sessionIdRef.current) return;
      setBotThinking(true);
      try {
        const cfg = getBotEngineConfig(botObj.elo);
        if (cfg.limitStrength) {
          await engine.setOption('UCI_LimitStrength', 'true');
          await engine.setOption('UCI_Elo', String(cfg.uciElo));
        } else {
          await engine.setOption('UCI_LimitStrength', 'false');
          await engine.setOption('Skill Level', String(cfg.skillLevel));
        }
        if (sessionId !== sessionIdRef.current) return;

        const evalRes = await engine.evaluate({
          fen: currentFen,
          depth: cfg.depth,
          multiPv: 1,
        });

        const bestUci = evalRes.bestmove;
        if (!bestUci || evalRes.cancelled || sessionId !== sessionIdRef.current) return;

        await new Promise((r) => setTimeout(r, cfg.delayMs));
        if (sessionId !== sessionIdRef.current) return;

        const res = await apiFetch(`/api/games/${gameObj.id}/bot-reply`, {
          method: 'POST',
          body: JSON.stringify({ uci: bestUci }),
        });
        if (sessionId !== sessionIdRef.current) return;

        setMoves((prev) => {
          const next = [...prev, res.move];
          setViewPly(next.length);
          return next;
        });

        playMoveSound(res.move, { opponent: true, gameOver: Boolean(res.gameOver) });
        if (res.gameOver) {
          setGameOver({ result: res.gameOver.result, reason: res.gameOver.termination });
          setBotReaction('Good game!');
          setModalDismissed(false);
        } else if (res.move.san?.includes('+')) {
          setBotReaction('Check!');
        } else if (res.move.san?.includes('x')) {
          setBotReaction('Nice trade.');
        } else {
          setBotReaction('Your move.');
        }
      } catch (err) {
        if (sessionId === sessionIdRef.current) {
          setError(err.message || 'Bot move failed.');
        }
      } finally {
        if (sessionId === sessionIdRef.current) {
          setBotThinking(false);
        }
      }
    },
    [playMoveSound]
  );

  const exitToLobby = useCallback(() => {
    sessionIdRef.current += 1;
    resetEngine();
    setActiveGame(null);
    setActiveBot(null);
    setMoves([]);
    setViewPly(0);
    setHintSquare(null);
    setPremove(null);
    setBotThinking(false);
    setBotReaction('');
    setGameOver(null);
    setModalDismissed(false);
    setConfirmResign(false);
    setError('');
  }, [resetEngine]);

  const handleStart = async () => {
    if (!selectedBotId) return;
    const sessionId = ++sessionIdRef.current;
    resetEngine();
    setError('');
    setGameOver(null);
    setModalDismissed(false);
    setHintSquare(null);
    setPremove(null);
    setBotThinking(false);
    setConfirmResign(false);
    try {
      const data = await apiFetch('/api/games/bot', {
        method: 'POST',
        body: JSON.stringify({
          bot_id: Number(selectedBotId),
          color: colorChoice,
          time_control_id: selectedTcId ? Number(selectedTcId) : null,
        }),
      });
      if (sessionId !== sessionIdRef.current) return;
      setActiveGame(data.game);
      setActiveBot(data.bot);
      setBotReaction(data.bot?.personality_quote || 'Let us play!');
      setMoves([]);
      setViewPly(0);
      setOrientation(data.game.human_color === 'b' ? 'black' : 'white');
      setWhiteTimeMs(data.game.white_time_ms);
      setBlackTimeMs(data.game.black_time_ms);
      playSound('start');

      // If human chose Black, bot makes the first move
      if (data.game.human_color === 'b') {
        requestBotReply(data.game, data.bot, data.game.initial_fen, sessionId);
      }
    } catch (err) {
      if (sessionId !== sessionIdRef.current) return;
      const isTransient = err?.status === 502 || err?.status === 503 || err?.status === 504;
      setError(
        isTransient
          ? 'Cannot reach the game server (502). Make sure the backend server is running on port 4000.'
          : err.message || 'Could not start bot game.'
      );
    }
  };

  const handleHumanMove = useCallback(
    (from, to, promotion) => {
      if (!activeGame || gameOver || botThinking || !derived.isLiveView) return false;
      if (derived.turn !== activeGame.human_color) return false;

      const sessionId = sessionIdRef.current;
      setHintSquare(null);
      setError('');

      apiFetch(`/api/games/${activeGame.id}/bot-move`, {
        method: 'POST',
        body: JSON.stringify({ from, to, ...(promotion ? { promotion } : {}) }),
      })
        .then((res) => {
          if (sessionId !== sessionIdRef.current) return;
          setMoves((prev) => {
            const next = [...prev, res.move];
            setViewPly(next.length);
            return next;
          });

          playMoveSound(res.move, { gameOver: Boolean(res.gameOver) });
          if (res.gameOver) {
            setGameOver({ result: res.gameOver.result, reason: res.gameOver.termination });
            setModalDismissed(false);
            return;
          }

          requestBotReply(activeGame, activeBot, res.fen, sessionId);
        })
        .catch((err) => {
          if (sessionId === sessionIdRef.current) {
            setError(err.message || 'Illegal move.');
          }
        });

      return true;
    },
    [activeGame, activeBot, gameOver, botThinking, derived.isLiveView, derived.turn, playMoveSound, requestBotReply]
  );

  const handleUndo = async () => {
    if (!activeGame || gameOver || botThinking || moves.length === 0) return;
    setError('');
    setHintSquare(null);
    try {
      const data = await apiFetch(`/api/games/${activeGame.id}/bot-undo`, {
        method: 'POST',
      });
      setMoves(data.moves || []);
      setViewPly((data.moves || []).length);
    } catch (err) {
      setError(err.message || 'Undo failed.');
    }
  };

  const handleHint = async () => {
    if (!activeGame || gameOver || botThinking || !engineRef.current) return;
    try {
      const res = await engineRef.current.evaluate({
        fen: derived.fen,
        depth: 8,
        multiPv: 1,
      });
      if (res.bestmove) {
        setHintSquare(res.bestmove.slice(0, 2));
      }
    } catch {
      // ignore
    }
  };

  const handleResign = async () => {
    if (!activeGame || gameOver) return;
    try {
      const res = await apiFetch(`/api/games/${activeGame.id}/resign`, {
        method: 'POST',
      });
      setGameOver({ result: res.result, reason: res.termination });
      setModalDismissed(false);
      setConfirmResign(false);
      playSound('end');
    } catch (err) {
      setError(err.message || 'Could not resign.');
    }
  };

  const getLegalTargets = useCallback(
    (sq) => {
      const list = derived.chess.moves({ square: sq, verbose: true });
      return list.map((m) => ({
        square: m.to,
        isCapture: Boolean(m.captured),
        isPromotion: Boolean(m.promotion),
      }));
    },
    [derived.chess]
  );

  const isPromotionMove = useCallback(
    (from, to) => {
      const list = derived.chess.moves({ square: from, verbose: true });
      return list.some((m) => m.to === to && Boolean(m.promotion));
    },
    [derived.chess]
  );

  useEffect(() => {
    if (!activeGame || gameOver || botThinking || !derived.isLiveView || derived.turn !== activeGame.human_color || !premove) return;
    const valid = validatePremove(derived.fen, premove);
    setPremove(null);
    if (valid) {
      handleHumanMove(valid.from, valid.to, valid.promotion);
    }
  }, [activeGame, gameOver, botThinking, derived.isLiveView, derived.turn, derived.fen, premove, handleHumanMove]);

  if (!activeGame) {
    return (
      <div className="grid" style={{ gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <h1 style={{ margin: 0 }}>Play vs Computer Bots</h1>
          <Link to="/play" className="btn btn-secondary">
            Back to Play Online
          </Link>
        </div>

        {error && (
          <div className="alert alert-error" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <span>{error}</span>
            <button type="button" className="btn btn-secondary" onClick={() => loadLobby(0)}>
              Retry
            </button>
          </div>
        )}

        {loadingLobby ? (
          <div className="card">Loading bots...</div>
        ) : (
          <>
            <div className="play-shell">
              <div className="play-landing-board-col">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="play-landing-player">
                    <Avatar name={isCoachMode ? 'Coach' : (selectedBot?.name || 'Bot')} size={32} shape="square" />
                    <span className="play-landing-name">
                      {isCoachMode ? `Coach (${coachLevel})` : (selectedBot ? `${selectedBot.name} (${selectedBot.elo})` : 'Bot')}
                    </span>
                  </div>
                  <span className="stat-value" style={{ fontSize: '1.1rem', background: 'var(--bg-surface)', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border)' }}>
                    10:00
                  </span>
                </div>

                <div className="play-landing-board">
                  <Chessboard
                    {...boardStyleProps}
                    id="bot-lobby-board"
                    position="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
                    arePiecesDraggable={false}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="play-landing-player">
                    <Avatar url={user?.avatar_url} name={user?.username || 'Player'} size={32} shape="square" />
                    <span className="play-landing-name">{user?.username || 'Player'}</span>
                    {user?.country_code && (
                      <span className={`fi fi-${user.country_code.toLowerCase()}`} title={user.country_code.toUpperCase()} />
                    )}
                  </div>
                  <span className="stat-value" style={{ fontSize: '1.1rem', background: 'var(--bg-surface)', padding: '0.25rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border)' }}>
                    10:00
                  </span>
                </div>
              </div>

              <section className="card play-panel" aria-label={isCoachMode ? 'Play Coach' : 'Play Bots'}>
                {isCoachMode ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                      <Avatar name="Coach" size={40} shape="square" />
                      <div>
                        <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Play Coach</h2>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Hints coming soon</span>
                      </div>
                    </div>
                    <div className="speech-bubble">
                      &ldquo;Choose a level and let&apos;s play a training game!&rdquo;
                    </div>
                    <div style={{ display: 'grid', gap: '0.5rem' }}>
                      {['Casual', 'Balanced', 'Challenging'].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          className={`btn ${coachLevel === lvl ? 'btn-primary' : 'btn-secondary'} hero-stack-btn`}
                          onClick={() => {
                            setCoachLevel(lvl);
                            const allBots = categories.flatMap((c) => c.bots || []);
                            if (allBots.length > 0) {
                              const idx = lvl === 'Casual' ? 0 : lvl === 'Balanced' ? Math.floor(allBots.length / 2) : allBots.length - 1;
                              setSelectedBotId(allBots[idx].id);
                            }
                          }}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary hero-start-btn"
                      disabled={!selectedBotId}
                      onClick={handleStart}
                    >
                      Play
                    </button>
                  </>
                ) : (
                  <>
                    {selectedBot && (
                      <div style={{ display: 'grid', gap: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <BotAvatar name={selectedBot.name} elo={selectedBot.elo} />
                          <div>
                            <strong>{selectedBot.name}</strong>{' '}
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>({selectedBot.elo})</span>
                          </div>
                        </div>
                        {selectedBot.personality_quote && (
                          <div className="speech-bubble">&ldquo;{selectedBot.personality_quote}&rdquo;</div>
                        )}
                      </div>
                    )}

                    <div style={{ display: 'grid', gap: '0.55rem', maxHeight: 320, overflowY: 'auto' }}>
                      {categories.map((cat) => {
                        const isOpen = openGroups[cat.id] !== false;
                        return (
                          <div key={cat.id}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              style={{ width: '100%', justifyContent: 'space-between', padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
                              onClick={() => setOpenGroups((g) => ({ ...g, [cat.id]: !isOpen }))}
                            >
                              <span>{cat.name}</span>
                              <span>{isOpen ? '▾' : '▸'}</span>
                            </button>
                            {isOpen && (
                              <div className="bot-avatar-grid" style={{ marginTop: '0.45rem' }}>
                                {cat.bots.map((b) => (
                                  <button
                                    key={b.id}
                                    type="button"
                                    className={`bot-tile ${selectedBotId === b.id ? 'selected' : ''}`}
                                    onClick={() => setSelectedBotId(b.id)}
                                  >
                                    <BotAvatar name={b.name} elo={b.elo} />
                                    <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                                      {b.name}
                                    </span>
                                    <span style={{ color: 'var(--text-muted)' }}>{b.elo}</span>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="bot-tc">Time</label>
                      <select id="bot-tc" value={selectedTcId} onChange={(e) => setSelectedTcId(e.target.value)}>
                        <option value="">No Timer</option>
                        {timeControls.map((tc) => (
                          <option key={tc.id} value={tc.id}>
                            {tc.label} ({tc.time_class})
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary hero-start-btn"
                      disabled={!selectedBotId}
                      onClick={handleStart}
                    >
                      Play
                    </button>
                  </>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    );
  }

  const canPlay =
    !gameOver &&
    !botThinking &&
    derived.isLiveView &&
    derived.turn === activeGame.human_color;

  const topColor = orientation === 'white' ? 'b' : 'w';
  const bottomColor = orientation === 'white' ? 'w' : 'b';

  const renderBar = (color) => {
    const isHuman = color === activeGame.human_color;
    const name = isHuman ? user?.display_name || 'You' : activeBot?.name || 'Bot';
    const rating = isHuman ? null : activeBot?.elo;
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ flex: 1 }}>
          <PlayerCard
            name={name}
            rating={rating}
            color={color}
            captured={color === 'w' ? derived.capturedByWhite : derived.capturedByBlack}
            materialAdvantage={
              color === 'w'
                ? Math.max(0, derived.materialDiffWhite)
                : Math.max(0, -derived.materialDiffWhite)
            }
            isTurn={!gameOver && derived.turn === color}
          />
        </div>
        {selectedTcId && (
          <GameClock
            timeMs={color === 'w' ? whiteTimeMs : blackTimeMs}
            active={!gameOver && derived.turn === color}
            label={color === 'w' ? 'White clock' : 'Black clock'}
          />
        )}
      </div>
    );
  };

  return (
    <div className="grid" style={{ gap: '1rem' }}>
      {error && <div className="alert alert-error">{error}</div>}

      {activeBot && (
        <div
          className="card"
          style={{
            padding: '0.6rem 0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem',
            color: 'var(--text-secondary)',
          }}
        >
          <BotAvatar name={activeBot.name} elo={activeBot.elo} />
          <div>
            <strong>{activeBot.name}:</strong>{' '}
            <span style={{ fontStyle: 'italic' }}>
              &ldquo;{botReaction || activeBot.personality_quote || 'Your move.'}&rdquo;
            </span>
            {botThinking && (
              <span style={{ marginLeft: '0.75rem', color: 'var(--accent)', fontWeight: 600 }}>
                Thinking...
              </span>
            )}
          </div>
        </div>
      )}

      <div className="board-layout">
        <div className="grid" style={{ gap: '0.65rem' }}>
          {renderBar(topColor)}
          <GameBoard
            fen={derived.fen}
            turn={derived.turn}
            orientation={orientation}
            lastMove={derived.lastMove}
            checkSquare={derived.checkSquare}
            checkmateOverlay={{
              active: checkmate.isAnimating,
              square: checkmate.matedKingSquare,
              color: checkmate.matedColor,
              winnerName: checkmateWinnerName,
            }}
            hintSquare={hintSquare}
            readOnly={!canPlay}
            canPremove={Boolean(preferences?.allow_premoves) && !gameOver && !botThinking && derived.turn !== activeGame.human_color && viewPly === moves.length}
            premove={premove}
            onPremove={(from, to) => { setPremove({ from, to }); playSound('premove'); }}
            onCancelPremove={() => setPremove(null)}
            preferences={preferences}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromotionMove}
            onMove={handleHumanMove}
          />
          {renderBar(bottomColor)}
        </div>

        <div className="grid" style={{ gap: '1rem' }}>
          <MoveList history={moves} viewPly={viewPly} onSelectPly={setViewPly} />

          <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            >
              Flip
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleHint}
              disabled={!canPlay}
            >
              Hint
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleUndo}
              disabled={moves.length === 0 || Boolean(gameOver) || botThinking}
            >
              Undo
            </button>
            {!gameOver && (
              !confirmResign ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setConfirmResign(true)}
                >
                  Resign
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleResign}
                >
                  Confirm Resign
                </button>
              )
            )}
            <button
              type="button"
              className="btn btn-secondary"
              onClick={exitToLobby}
            >
              Choose Bot
            </button>
          </div>
        </div>
      </div>

      {checkmate.showReview && (
        <CheckmateReviewPanel
          result={gameOver?.result}
          userColor={activeGame?.human_color || null}
          winnerName={checkmateWinnerName}
          accuracies={postGameReview.accuracies}
          countsBySide={postGameReview.countsBySide}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onRetry={postGameReview.retry}
          onNewGame={exitToLobby}
          onRematch={handleStart}
          rematchLabel="Rematch"
          onReview={() =>
            navigate(`/game/${activeGame.id}/review`, {
              state: { review: postGameReview.review || null },
            })
          }
          onClose={checkmate.dismissReview}
        />
      )}

      {!checkmate.isCheckmate && !modalDismissed && (
        <GameOverModal
          gameOver={gameOver}
          counts={postGameReview.counts}
          partialCounts={postGameReview.partialCounts}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onNewGame={exitToLobby}
          onRematch={handleStart}
          rematchLabel="Rematch"
          onReview={() => navigate(`/game/${activeGame.id}/review`)}
          onClose={() => setModalDismissed(true)}
        />
      )}
    </div>
  );
}
