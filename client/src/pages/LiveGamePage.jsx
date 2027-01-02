import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { emitWithAck } from '../api/socket.js';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { GameClock } from '../components/chess/GameClock.jsx';
import { GameOverModal } from '../components/chess/GameOverModal.jsx';
import { CheckmateReviewPanel } from '../components/chess/CheckmateReviewPanel.jsx';
import { MoveList } from '../components/chess/MoveList.jsx';
import { PlayerCard } from '../components/chess/PlayerCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { computeCapturedAndMaterial, findCheckSquare } from '../hooks/useChessGame.js';
import { useGameSocket } from '../hooks/useGameSocket.js';
import { useChessSounds } from '../hooks/useChessSounds.js';
import { useCheckmateSequence } from '../hooks/useCheckmateSequence.js';
import { usePostGameReview } from '../hooks/usePostGameReview.js';
import { validatePremove } from '../utils/gameplayPrefs.js';
import { chess960View } from '../chess/chess960View.js';

export function LiveGamePage() {
  const { id } = useParams();
  const gameId = Number(id);
  const navigate = useNavigate();
  const { user, ratings, preferences } = useAuth();
  const { playSound, playMoveSound } = useChessSounds();
  const endingMoveRef = useRef(false);
  const startedSoundRef = useRef(null);

  const [gameMeta, setGameMeta] = useState(null);
  const [moves, setMoves] = useState([]);
  const [viewPly, setViewPly] = useState(0);
  const [status, setStatus] = useState('loading'); // loading | active | finished | aborted | error
  const [errorMsg, setErrorMsg] = useState('');
  const [toast, setToast] = useState('');
  const [orientation, setOrientation] = useState('white');
  const [gameOver, setGameOver] = useState(null);
  const [ratingDelta, setRatingDelta] = useState(null);
  const [modalDismissed, setModalDismissed] = useState(false);

  const [drawOfferedByOpp, setDrawOfferedByOpp] = useState(false);
  const [premove, setPremove] = useState(null);
  const [rematchOfferFromOpp, setRematchOfferFromOpp] = useState(false);
  const [rematchSent, setRematchSent] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [copyMsg, setCopyMsg] = useState('');

  // Disconnect countdown
  const [oppDisconnectSec, setOppDisconnectSec] = useState(null);

  // Server-synced clock state
  const clockSyncRef = useRef({
    w: 0,
    b: 0,
    turn: 'w',
    running: false,
    syncedAtLocal: Date.now(),
  });
  const [displayClocks, setDisplayClocks] = useState({ w: 0, b: 0 });

  const myColor = useMemo(() => {
    if (!user || !gameMeta) return null;
    if (gameMeta.white_user_id === user.id) return 'w';
    if (gameMeta.black_user_id === user.id) return 'b';
    return null;
  }, [user, gameMeta]);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  const syncClocks = useCallback((clocks, turn, plyCount, serverTime) => {
    const offset = serverTime ? Date.now() - serverTime : 0;
    clockSyncRef.current = {
      w: clocks.w,
      b: clocks.b,
      turn,
      running: plyCount >= 2,
      syncedAtLocal: Date.now() - Math.max(0, offset),
    };
    setDisplayClocks({ w: clocks.w, b: clocks.b });
  }, []);

  const loadGame = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    try {
      const data = await apiFetch(`/api/games/${gameId}`);
      const g = data.game;
      setGameMeta(g);
      const loadedMoves = (g.moves || []).map((m) => ({
        ply: m.ply,
        san: m.san,
        uci: m.uci,
        fen: m.fen_after,
        checkCounts: m.check_counts,
      }));
      setMoves(loadedMoves);
      setViewPly(loadedMoves.length);

      if (user && g.black_user_id === user.id) {
        setOrientation('black');
      } else {
        setOrientation('white');
      }

      const turn = loadedMoves.length % 2 === 0 ? 'w' : 'b';
      syncClocks(
        { w: g.white_time_ms, b: g.black_time_ms },
        turn,
        loadedMoves.length,
        Date.now()
      );

      if (g.status === 'active') {
        setStatus('active');
        setGameOver(null);
        if (!loadedMoves.length && startedSoundRef.current !== gameId) {
          startedSoundRef.current = gameId;
          playSound('start');
        }
      } else {
        setStatus(g.status);
        setGameOver({ result: g.result, reason: g.termination });
      }
    } catch (err) {
      setStatus('error');
      setErrorMsg(err.message || 'Game not found.');
    }
  }, [gameId, user, syncClocks, playSound]);

  useEffect(() => {
    loadGame();
  }, [loadGame]);

  // Smooth local clock interpolation via requestAnimationFrame
  useEffect(() => {
    if (status !== 'active') return undefined;
    let rafId;
    const tick = () => {
      const sync = clockSyncRef.current;
      if (sync.running) {
        const elapsed = Math.max(0, Date.now() - sync.syncedAtLocal);
        setDisplayClocks({
          w: sync.turn === 'w' ? Math.max(0, sync.w - elapsed) : sync.w,
          b: sync.turn === 'b' ? Math.max(0, sync.b - elapsed) : sync.b,
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [status]);

  // Opponent disconnect countdown
  useEffect(() => {
    if (oppDisconnectSec == null || oppDisconnectSec <= 0) return undefined;
    const id = setInterval(() => {
      setOppDisconnectSec((s) => (s != null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [oppDisconnectSec]);

  const socketHandlers = useMemo(
    () => ({
      'game:state': (data) => {
        if (data.gameId !== gameId) return;
        const nextMoves = (data.moves || []).map((m) => ({
          ply: m.ply,
          san: m.san,
          uci: m.uci,
          checkCounts: m.checkCounts,
        }));
        setMoves(nextMoves);
        setViewPly((prev) =>
          prev >= nextMoves.length - 1 ? nextMoves.length : prev
        );
        syncClocks(data.clocks, data.turn, nextMoves.length, data.server_time);
        setDrawOfferedByOpp(
          Boolean(data.drawOfferBy && myColor && data.drawOfferBy !== myColor)
        );
      },
      'game:move': (data) => {
        if (data.gameId !== gameId) return;
        const mover = data.fen?.split(' ')[1] === 'w' ? 'b' : 'w';
        endingMoveRef.current = Boolean(data.gameOver);
        playMoveSound(data, { opponent: mover !== myColor, gameOver: endingMoveRef.current });
      },
      'game:over': (data) => {
        if (data.gameId !== gameId) return;
        setStatus(data.status);
        setGameOver({ result: data.result, reason: data.termination });
        setModalDismissed(false);
        setDrawOfferedByOpp(false);
        setOppDisconnectSec(null);
        clockSyncRef.current.running = false;
        if (!endingMoveRef.current) playSound('end');
        endingMoveRef.current = false;

        if (data.ratingChanges && myColor) {
          const mine =
            myColor === 'w' ? data.ratingChanges.white : data.ratingChanges.black;
          if (mine) setRatingDelta(mine.after - mine.before);
        }
      },
      'draw:offer': (data) => {
        if (data.gameId === gameId) setDrawOfferedByOpp(true);
      },
      'draw:decline': (data) => {
        if (data.gameId === gameId) showToast('Draw offer declined.');
      },
      'rematch:offer': (data) => {
        if (data.gameId === gameId) setRematchOfferFromOpp(true);
      },
      'game:start': (data) => {
        navigate(`/game/${data.gameId}`);
      },
      'game:opponent_disconnected': (data) => {
        if (data.gameId === gameId) {
          setOppDisconnectSec(Math.ceil((data.graceMs || 60000) / 1000));
        }
      },
      'game:opponent_reconnected': (data) => {
        if (data.gameId === gameId) {
          setOppDisconnectSec(null);
          showToast('Opponent reconnected.');
        }
      },
    }),
    [gameId, myColor, playSound, playMoveSound, syncClocks, showToast, navigate]
  );

  useGameSocket(socketHandlers);

  // Derive board state from initial_fen + moves up to viewPly
  const derived = useMemo(() => {
    const startFen = gameMeta?.initial_fen;
    if (gameMeta?.variant === 'chess960' && startFen) {
      return { ...chess960View(startFen, moves, viewPly), isLiveView: viewPly === moves.length };
    }
    const chess = startFen ? new Chess(startFen) : new Chess();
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

    const isLiveView = viewPly === moves.length;
    const material = computeCapturedAndMaterial(verboseHistory);

    return {
      chess,
      fen: chess.fen(),
      turn: chess.turn(),
      lastMove,
      isLiveView,
      checkSquare: isLiveView ? findCheckSquare(chess) : null,
      ...material,
    };
  }, [gameMeta, moves, viewPly]);

  const getLegalTargets = useCallback(
    (sq) => {
      if (gameMeta?.variant === 'chess960') return derived.targets(sq);
      const list = derived.chess.moves({ square: sq, verbose: true });
      return list.map((m) => ({
        square: m.to,
        isCapture: Boolean(m.captured),
        isPromotion: Boolean(m.promotion),
      }));
    },
    [derived, gameMeta?.variant]
  );

  const isPromotionMove = useCallback(
    (from, to) => {
      if (gameMeta?.variant === 'chess960') return derived.targets(from).some(t => t.square === to && t.isPromotion);
      const list = derived.chess.moves({ square: from, verbose: true });
      return list.some((m) => m.to === to && Boolean(m.promotion));
    },
    [derived, gameMeta?.variant]
  );

  const handleMove = (from, to, promotion) => {
    if (status !== 'active' || !derived.isLiveView || !myColor || derived.turn !== myColor) {
      return false;
    }
    emitWithAck('game:move', { gameId, from, to, promotion }).catch((err) => {
      showToast(err.message || 'Move rejected.');
    });
    return true;
  };

  const handleResign = async () => {
    try {
      await emitWithAck('game:resign', { gameId });
      setConfirmResign(false);
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleAbort = async () => {
    try {
      await emitWithAck('game:abort', { gameId });
    } catch (err) {
      showToast(err.message);
    }
  };

  useEffect(() => {
    if (status !== 'active' || !derived.isLiveView || myColor === null || derived.turn !== myColor || !premove) return;
    const valid = validatePremove(derived.fen, premove);
    setPremove(null);
    if (valid) {
      handleMove(valid.from, valid.to, valid.promotion);
    }
  }, [status, derived.isLiveView, myColor, derived.turn, derived.fen, premove, handleMove]);

  const handleOfferDraw = async () => {
    try {
      await emitWithAck('draw:offer', { gameId });
      showToast('Draw offer sent.');
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleRematch = async () => {
    try {
      if (rematchOfferFromOpp) {
        await emitWithAck('rematch:accept', { gameId });
      } else {
        await emitWithAck('rematch:offer', { gameId });
        setRematchSent(true);
      }
    } catch (err) {
      showToast(err.message);
    }
  };

  const handleCopyPgn = async () => {
    try {
      const pgn = moves.map((m, idx) => (idx % 2 === 0 ? `${idx / 2 + 1}. ${m.san}` : m.san)).join(' ');
      const withSetup = gameMeta?.variant === 'chess960'
        ? `[Variant "Chess960"]\n[SetUp "1"]\n[FEN "${gameMeta.initial_fen}"]\n\n${pgn}` : pgn;
      await navigator.clipboard.writeText(withSetup);
      setCopyMsg('PGN copied!');
      setTimeout(() => setCopyMsg(''), 2000);
    } catch {
      setCopyMsg('Copy failed');
    }
  };

  const postGameReview = usePostGameReview({
    gameId: gameMeta?.id || null,
    initialFen: gameMeta?.initial_fen || undefined,
    moves,
    gameOver,
    variant: gameMeta?.variant || 'standard',
    playerColor: myColor || 'w',
    canSave: Boolean(user && myColor),
    depth: 10,
  });

  const checkmate = useCheckmateSequence({
    gameOver,
    fen: derived.fen,
    variant: gameMeta?.variant || 'standard',
  });

  const checkmateWinnerName =
    gameOver?.result === '1-0'
      ? gameMeta?.white_username || 'White'
      : gameMeta?.black_username || 'Black';

  const currentCategoryRating = useMemo(() => {
    const cls = gameMeta?.time_class;
    if (!cls || !Array.isArray(ratings)) return null;
    const found = ratings.find((r) => r.category === cls);
    return found ? found.rating : null;
  }, [gameMeta?.time_class, ratings]);

  if (status === 'loading') return <div className="card">Loading game...</div>;

  if (status === 'error') {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Game Unavailable</h1>
        <p className="alert alert-error">{errorMsg}</p>
        <Link to="/play" className="btn btn-secondary">
          Back to Play
        </Link>
      </div>
    );
  }

  const canPlay =
    status === 'active' &&
    derived.isLiveView &&
    myColor !== null &&
    derived.turn === myColor;

  const topColor = orientation === 'white' ? 'b' : 'w';
  const bottomColor = orientation === 'white' ? 'w' : 'b';

  const renderBar = (color) => {
    const name =
      color === 'w'
        ? gameMeta.white_username || 'White'
        : gameMeta.black_username || 'Black';
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}>
        <div style={{ flex: 1 }}>
          <PlayerCard
            name={name}
            color={color}
            checks={gameMeta.variant === 'three_check' ? (moves[viewPly - 1]?.checkCounts?.[color] ?? 0) : null}
            captured={color === 'w' ? derived.capturedByWhite : derived.capturedByBlack}
            materialAdvantage={
              color === 'w'
                ? Math.max(0, derived.materialDiffWhite)
                : Math.max(0, -derived.materialDiffWhite)
            }
            isTurn={status === 'active' && derived.turn === color}
          />
        </div>
        <GameClock
          timeMs={color === 'w' ? displayClocks.w : displayClocks.b}
          active={status === 'active' && moves.length >= 2 && derived.turn === color}
          label={color === 'w' ? 'White clock' : 'Black clock'}
        />
      </div>
    );
  };

  return (
    <div className="grid" style={{ gap: '1rem' }}>
      {toast && (
        <div className="alert alert-error" role="alert">
          {toast}
        </div>
      )}

      {oppDisconnectSec != null && status === 'active' && (
        <div className="alert alert-error" role="status">
          Opponent disconnected — abandonment win in {oppDisconnectSec}s unless they reconnect.
        </div>
      )}

      {drawOfferedByOpp && status === 'active' && (
        <div
          className="alert alert-success"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem' }}
        >
          <span>Your opponent offered a draw.</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => emitWithAck('draw:accept', { gameId })}
            >
              Accept
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setDrawOfferedByOpp(false);
                emitWithAck('draw:decline', { gameId });
              }}
            >
              Decline
            </button>
          </div>
        </div>
      )}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(280px, 480px) minmax(260px, 1fr)',
          gap: '1.25rem',
          alignItems: 'start',
        }}
      >
        <div className="grid" style={{ gap: '0.65rem' }}>
          {renderBar(topColor)}
          <GameBoard
            fen={derived.fen}
            turn={derived.turn}
            variant={gameMeta?.variant || 'standard'}
            orientation={orientation}
            lastMove={derived.lastMove}
            checkSquare={derived.checkSquare}
            checkmateOverlay={{
              active: checkmate.isAnimating,
              square: checkmate.matedKingSquare,
              color: checkmate.matedColor,
              winnerName: checkmateWinnerName,
            }}
            readOnly={!canPlay}
            canPremove={gameMeta.variant !== 'chess960' && Boolean(preferences?.allow_premoves) && status === 'active' && Boolean(myColor) && derived.turn !== myColor && viewPly === moves.length}
            premove={premove}
            onPremove={(from, to) => { setPremove({ from, to }); playSound('premove'); }}
            onCancelPremove={() => setPremove(null)}
            preferences={preferences}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromotionMove}
            onMove={handleMove}
          />
          {renderBar(bottomColor)}
        </div>

        <div className="grid" style={{ gap: '1rem' }}>
          <div className="card" style={{ padding: '0.75rem 1rem' }}>
            <strong>{gameMeta.time_control_label}</strong> ·{' '}
            <span>{gameMeta.is_rated ? 'Rated' : 'Casual'}</span> ·{' '}
            <span style={{ color: 'var(--text-secondary)' }}>
              {myColor ? `Playing as ${myColor === 'w' ? 'White' : 'Black'}` : 'Spectating'}
            </span>
          </div>

          <MoveList history={moves} viewPly={viewPly} onSelectPly={setViewPly} />

          <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
            >
              Flip
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleCopyPgn}>
              {copyMsg || 'Copy PGN'}
            </button>

            {myColor && status === 'active' && (
              <>
                {moves.length < 2 && (
                  <button type="button" className="btn btn-secondary" onClick={handleAbort}>
                    Abort
                  </button>
                )}
                <button type="button" className="btn btn-secondary" onClick={handleOfferDraw}>
                  Offer Draw
                </button>
                {!confirmResign ? (
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setConfirmResign(true)}
                  >
                    Resign
                  </button>
                ) : (
                  <button type="button" className="btn btn-danger" onClick={handleResign}>
                    Confirm Resign
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {checkmate.showReview && (
        <CheckmateReviewPanel
          result={gameOver?.result}
          userColor={myColor || null}
          winnerName={checkmateWinnerName}
          rating={currentCategoryRating}
          ratingDelta={ratingDelta}
          newGameLabel={gameMeta?.time_control_label ? `New ${gameMeta.time_control_label}` : 'New Game'}
          accuracies={postGameReview.accuracies}
          countsBySide={postGameReview.countsBySide}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onRetry={postGameReview.retry}
          onReview={() =>
            navigate(`/game/${gameId}/review`, {
              state: { review: postGameReview.review || null },
            })
          }
          onNewGame={() => navigate('/play')}
          onRematch={myColor ? handleRematch : null}
          rematchLabel={
            rematchOfferFromOpp
              ? 'Accept Rematch'
              : rematchSent
              ? 'Rematch Sent'
              : 'Rematch'
          }
          onClose={checkmate.dismissReview}
        />
      )}

      {!checkmate.isCheckmate && !modalDismissed && (
        <GameOverModal
          variant={gameMeta?.variant || 'standard'}
          gameOver={gameOver}
          ratingDelta={ratingDelta}
          counts={postGameReview.counts}
          partialCounts={postGameReview.partialCounts}
          analyzing={postGameReview.analyzing}
          progress={postGameReview.progress}
          total={postGameReview.total}
          analysisError={postGameReview.error}
          onNewGame={() => navigate('/play')}
          onReview={!gameMeta?.variant || gameMeta.variant === 'standard' ? () => navigate(`/game/${gameId}/review`) : null}
          onRematch={myColor ? handleRematch : null}
          rematchLabel={
            rematchOfferFromOpp
              ? 'Accept Rematch'
              : rematchSent
              ? 'Rematch Sent'
              : 'Rematch'
          }
          onClose={() => setModalDismissed(true)}
        />
      )}
    </div>
  );
}
