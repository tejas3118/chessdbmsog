import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { EvalBar } from '../components/chess/EvalBar.jsx';
import { pickTopReviewCards } from '../components/chess/CheckmateReviewPanel.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { analyzeGamePositions, saveGameReview } from '../utils/gameAnalysis.js';
import { winPercent } from '../utils/review.js';
import { evalBarWhitePercent, findOpening, formatScore } from '../utils/analysisHelpers.js';
import { classificationLabels, classificationStyle } from '../utils/reviewClassification.js';
import '../styles/gameReview.css';

const FIGURINE_MAP = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞' },
};

function formatMoveFigurine(san, isWhite) {
  if (!san) return '';
  const ch = san[0];
  const map = isWhite ? FIGURINE_MAP.w : FIGURINE_MAP.b;
  if (Object.hasOwn(map, ch)) {
    return `${map[ch]} ${san.slice(1)}`;
  }
  return san;
}

function formatMoveTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const sec = ms / 1000;
  return sec >= 10 ? `${Math.round(sec)}s` : `${sec.toFixed(1)}s`;
}

function EvalGraph({ series, selected, onSelect }) {
  const points = series.map((p, i) => [
    series.length === 1 ? 0 : (i * 100) / (series.length - 1),
    100 - winPercent(p),
  ]);
  return (
    <div style={{ padding: '0.65rem 0.75rem', borderBottom: '1px solid var(--border)' }}>
      <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '0.35rem' }}>
        Evaluation · White win chance
      </div>
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ width: '100%', height: 112, background: '#1e1d1b', borderRadius: 6 }}
        aria-label="Evaluation graph"
      >
        <line x1="0" y1="50" x2="100" y2="50" stroke="#59564f" strokeWidth="0.6" />
        <polyline points={points.map((p) => p.join(',')).join(' ')} fill="none" stroke="#81b64c" strokeWidth="1.2" />
        {points.map(([x, y], i) => (
          <g key={i}>
            <circle cx={x} cy={y} r={i === selected ? 2.2 : 1} fill={i === selected ? '#ffd166' : '#81b64c'} />
            <rect
              x={Math.max(0, x - 50 / series.length)}
              y="0"
              width={Math.min(100 - Math.max(0, x - 50 / series.length), 100 / series.length)}
              height="100"
              fill="transparent"
              role="button"
              tabIndex={0}
              aria-label={`Position ${i}`}
              onClick={() => onSelect(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(i);
                }
              }}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

function BadgeGlyph({ badge }) {
  if (badge.key === 'best') {
    return (
      <svg width="12" height="12" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
        <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9L12 2.5z" />
      </svg>
    );
  }
  if (badge.key === 'excellent') {
    return (
      <svg width="11" height="11" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
        <path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zm2 9V10l4.3-6.1a1.5 1.5 0 0 1 2.7.9V9h3.8a2 2 0 0 1 2 2.3l-1.1 7A2 2 0 0 1 18.7 20H9z" />
      </svg>
    );
  }
  return <span>{badge.symbol}</span>;
}

export function GameReviewPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, preferences } = useAuth();

  const [game, setGame] = useState(null);
  const [review, setReview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ply, setPly] = useState(0);
  const [subTab, setSubTab] = useState('moves'); // 'moves' | 'info' | 'openings'
  const [analysisOn, setAnalysisOn] = useState(true);
  const [showBest, setShowBest] = useState(true);
  const [showEvalBar, setShowEvalBar] = useState(true);
  const [showSettings, setShowSettings] = useState(false);
  const [depth, setDepth] = useState(12);
  const [orientation, setOrientation] = useState('white');
  const [autoplay, setAutoplay] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState('');
  const [copyMsg, setCopyMsg] = useState('');
  const [error, setError] = useState('');
  const [unsaved, setUnsaved] = useState(false);
  const jobRef = useRef(0);
  const activeMoveRef = useRef(null);

  function cancel() {
    jobRef.current += 1;
    setRunning(false);
  }

  useEffect(() => {
    let live = true;
    const passedReview = location.state?.review || null;
    const passedGame = location.state?.game || null;

    if (id === 'local' && passedGame) {
      setGame(passedGame);
      setReview(passedReview);
      setError('');
      setPly(0);
      setUnsaved(false);
      setRunning(false);
      setLoading(false);
      return () => {
        live = false;
        jobRef.current += 1;
      };
    }

    setLoading(true);
    setGame(null);
    setReview(null);
    setError('');
    setPly(0);
    setUnsaved(false);
    setRunning(false);
    Promise.all([apiFetch(`/api/games/${id}`), apiFetch(`/api/games/${id}/review`)])
      .then(([g, r]) => {
        if (!live) return;
        setGame(g.game);
        setReview(r.review || passedReview);
        if (user && g.game?.black_user_id === user.id && g.game?.white_user_id !== user.id) {
          setOrientation('black');
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
      jobRef.current += 1;
    };
  }, [id, location.state, user?.id]);

  const maxPly = game?.moves?.length || 0;

  useEffect(() => {
    if (!autoplay) return undefined;
    if (ply >= maxPly) {
      setAutoplay(false);
      return undefined;
    }
    const t = setTimeout(() => setPly((p) => Math.min(maxPly, p + 1)), 750);
    return () => clearTimeout(t);
  }, [autoplay, ply, maxPly]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
      if (e.key === 'ArrowLeft') { setAutoplay(false); setPly((p) => Math.max(0, p - 1)); }
      if (e.key === 'ArrowRight') { setAutoplay(false); setPly((p) => Math.min(maxPly, p + 1)); }
      if (e.key === 'ArrowUp') { setAutoplay(false); setPly(0); }
      if (e.key === 'ArrowDown') { setAutoplay(false); setPly(maxPly); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [maxPly]);

  useEffect(() => {
    activeMoveRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [ply]);

  async function save(data) {
    const saved = await saveGameReview(id, data);
    setReview(saved);
    setUnsaved(false);
  }

  async function start() {
    if (!game) return;
    const runId = ++jobRef.current;
    const isCancelled = () => jobRef.current !== runId;
    setRunning(true);
    setProgress(0);
    setError('');
    try {
      const data = await analyzeGamePositions({
        initialFen: game.initial_fen,
        moves: game.moves,
        depth,
        multiPv: 2,
        shouldCancel: isCancelled,
        onProgress: (done) => {
          if (!isCancelled()) setProgress(done);
        },
      });
      if (!data || isCancelled()) return;
      const { counts, ...payload } = data;
      setReview(payload);
      if (id !== 'local') {
        setUnsaved(true);
        try {
          await save(payload);
        } catch (e) {
          setError(`Review could not be saved: ${e.message}`);
        }
      }
    } catch (e) {
      if (!isCancelled()) setError(e.message || 'Analysis failed.');
    } finally {
      if (!isCancelled()) setRunning(false);
    }
  }

  const opening = useMemo(() => {
    if (!game?.moves?.length) return null;
    return findOpening(game.moves.slice(0, Math.max(ply, Math.min(game.moves.length, 10))));
  }, [game?.moves, ply]);

  if (loading) return <div className="card">Loading review…</div>;
  if (!game) return <div className="card">{error || 'Game unavailable.'}</div>;

  const participant = user && (user.id === game.white_user_id || user.id === game.black_user_id);
  const canAnalyze = Boolean(participant || id === 'local');
  const positions = [game.initial_fen, ...game.moves.map((m) => m.fen_after || m.fen)];
  const history = game.moves.map((m, i) => ({
    ...m,
    classification: review?.classifications?.[i]?.classification,
  }));
  const selectedMove = ply > 0 ? history[ply - 1] : null;
  const badgeStyle = analysisOn ? classificationStyle(selectedMove?.classification) : null;
  const evaluation = analysisOn ? review?.eval_series?.[ply] : null;
  const score = evaluation ? { scoreCp: evaluation.cp, mate: evaluation.mate } : null;

  const whiteCounts = {};
  const blackCounts = {};
  for (let i = 0; i < history.length; i += 1) {
    const cls = history[i].classification;
    if (!cls) continue;
    if (i % 2 === 0) whiteCounts[cls] = (whiteCounts[cls] || 0) + 1;
    else blackCounts[cls] = (blackCounts[cls] || 0) + 1;
  }

  const focusCounts =
    user && game.black_user_id === user.id && game.white_user_id !== user.id
      ? blackCounts
      : whiteCounts;
  const summaryBadges = review ? pickTopReviewCards(focusCounts) : [];

  const movePairs = [];
  for (let i = 0; i < history.length; i += 2) {
    movePairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: history[i],
      whitePly: i + 1,
      black: history[i + 1] || null,
      blackPly: i + 2,
    });
  }

  const isMistake = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(selectedMove?.classification);
  const prevEval = ply > 0 ? review?.eval_series?.[ply - 1] : null;
  const bestUciForPly = analysisOn && showBest ? (retrying ? prevEval?.bestmove : evaluation?.bestmove) : null;

  const verdict = review
    ? review.white_accuracy >= review.black_accuracy + 5
      ? `White played more accurately (${review.white_accuracy.toFixed(1)}% vs ${review.black_accuracy.toFixed(1)}%).`
      : review.black_accuracy >= review.white_accuracy + 5
        ? `Black played more accurately (${review.black_accuracy.toFixed(1)}% vs ${review.white_accuracy.toFixed(1)}%).`
        : `Closely contested game (${review.white_accuracy.toFixed(1)}% vs ${review.black_accuracy.toFixed(1)}%).`
    : null;

  const handleRetryMove = (from, to, promotion) => {
    if (!retrying || ply <= 0) return false;
    const uci = `${from}${to}${promotion || ''}`;
    const expected = prevEval?.bestmove;
    if (expected && uci.toLowerCase() === expected.toLowerCase()) {
      setRetryFeedback('Great! That is the best move.');
      setRetrying(false);
    } else {
      setRetryFeedback('Not quite — try another move or click Show Best Move.');
    }
    return false;
  };

  const handleCopyPgn = async () => {
    try {
      await navigator.clipboard?.writeText(game.pgn || history.map((m) => m.san).join(' '));
      setCopyMsg('Copied!');
      setTimeout(() => setCopyMsg(''), 1800);
    } catch {
      setCopyMsg('Failed');
    }
  };

  const coachNote = selectedMove?.classification
    ? selectedMove.classification === 'brilliant'
      ? 'Brilliant sacrifice! That move creates decisive play.'
      : selectedMove.classification === 'blunder'
        ? 'That was a blunder — check for hanging pieces or tactics.'
        : selectedMove.classification === 'mistake'
          ? 'A mistake here; look for a more active continuation.'
          : selectedMove.classification === 'inaccuracy'
            ? 'Slight inaccuracy — there was a cleaner option.'
            : selectedMove.classification === 'best' || selectedMove.classification === 'great'
              ? 'Strong move! You found the top idea.'
              : 'Solid move.'
    : null;

  return (
    <div className="grid" style={{ gap: '0.75rem' }}>
      {error && <p role="alert" className="alert alert-error" style={{ margin: 0 }}>{error}</p>}
      {unsaved && review && (
        <button
          type="button"
          className="btn btn-secondary"
          style={{ width: 'fit-content' }}
          onClick={async () => {
            try {
              setError('');
              await save(review);
            } catch (e) {
              setError(e.message);
            }
          }}
        >
          Retry saving
        </button>
      )}

      <div className="review-layout">
        {/* Left: Eval bar + Board */}
        <div className="review-board-col">
          <div className="review-board-row">
            {showEvalBar && (
              <EvalBar
                whitePct={evalBarWhitePercent(score)}
                label={score ? formatScore(score) : '—'}
                height={480}
              />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <GameBoard
                fen={retrying && ply > 0 ? positions[ply - 1] : positions[ply]}
                orientation={orientation}
                readOnly={!retrying}
                preferences={preferences}
                boardWidth={480}
                bestMove={bestUciForPly}
                onMove={handleRetryMove}
                reviewBadge={
                  badgeStyle && selectedMove?.uci
                    ? {
                        ...badgeStyle,
                        square: selectedMove.uci.slice(2, 4),
                        label: selectedMove.classification,
                      }
                    : null
                }
              />
            </div>
          </div>

          {retryFeedback && (
            <div className="alert alert-success" role="status" style={{ margin: 0 }}>
              {retryFeedback}
            </div>
          )}
        </div>

        {/* Right: Structured Analysis & Game Review panel */}
        <aside className="review-panel" aria-label="Game review panel">
          {/* 1. Top action bar */}
          <div className="review-top-bar">
            <button
              type="button"
              className="review-top-btn active"
              onClick={() => setSubTab('moves')}
            >
              <span
                className="review-top-close"
                role="button"
                tabIndex={0}
                aria-label="Close review"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(-1);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.stopPropagation();
                    navigate(-1);
                  }
                }}
              >
                ×
              </span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="12" cy="13" r="8" />
                <path d="M12 9v4l2.5 2.5M9 2h6M12 2v3" strokeLinecap="round" />
              </svg>
              <span>Analysis</span>
            </button>

            <Link to="/play" className="review-top-btn">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="4" opacity="0.22" />
                <path d="M12 7v10M7 12h10" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
              <span>New Game</span>
            </Link>

            <Link to="/games/archive" className="review-top-btn">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="3" y="3" width="6" height="6" />
                <rect x="15" y="3" width="6" height="6" />
                <rect x="9" y="9" width="6" height="6" />
                <rect x="3" y="15" width="6" height="6" />
                <rect x="15" y="15" width="6" height="6" />
              </svg>
              <span>Games</span>
            </Link>

            <button
              type="button"
              className={`review-top-btn ${subTab === 'info' ? 'active' : ''}`}
              onClick={() => setSubTab('info')}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="9" cy="8" r="3.5" />
                <path d="M2.5 19c0-3 3-5 6.5-5s6.5 2 6.5 5" />
                <circle cx="17" cy="9" r="2.7" opacity="0.7" />
                <path d="M16 14.3c2.8.3 5 1.8 5 4.7" opacity="0.7" />
              </svg>
              <span>Players</span>
            </button>
          </div>

          {/* 2. Sub-tabs */}
          <div className="review-subtabs" role="tablist">
            {['moves', 'info', 'openings'].map((tab) => (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={subTab === tab}
                className={`review-subtab ${subTab === tab ? 'active' : ''}`}
                onClick={() => setSubTab(tab)}
              >
                {tab === 'moves' ? 'Moves' : tab === 'info' ? 'Info' : 'Openings'}
              </button>
            ))}
          </div>

          {/* 3. Engine toggle row */}
          <div className="review-engine-row">
            <label className="review-toggle-label">
              <button
                type="button"
                role="switch"
                aria-checked={analysisOn}
                aria-label="Toggle analysis overlay"
                className={`review-switch ${analysisOn ? 'on' : ''}`}
                onClick={() => setAnalysisOn((v) => !v)}
              >
                <span className="review-switch-knob" />
              </button>
              <span>Analysis</span>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: 'var(--text-muted)' }}>
              <span>Stockfish 19 Lite</span>
              <button
                type="button"
                className="review-icon-btn"
                aria-label="Analysis settings"
                onClick={() => setShowSettings((v) => !v)}
                style={{ padding: '0.15rem' }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm9 3.5c0-.5 0-1-.1-1.4l2-1.5-2-3.4-2.3.9a7.6 7.6 0 0 0-2.4-1.4L15.8 2h-4l-.4 2.4a7.6 7.6 0 0 0-2.4 1.4l-2.3-.9-2 3.4 2 1.5a7.5 7.5 0 0 0 0 2.8l-2 1.5 2 3.4 2.3-.9a7.6 7.6 0 0 0 2.4 1.4l.4 2.4h4l.4-2.4a7.6 7.6 0 0 0 2.4-1.4l2.3.9 2-3.4-2-1.5c.1-.5.1-.9.1-1.4z" />
                </svg>
              </button>
            </div>
          </div>

          {showSettings && (
            <div style={{ padding: '0.5rem 0.75rem', background: 'var(--bg-surface-2)', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
              <label htmlFor="review-depth" style={{ margin: 0 }}>Engine depth</label>
              <select id="review-depth" value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
                <option value={8}>Fast (depth 8)</option>
                <option value={10}>Balanced (depth 10)</option>
                <option value={12}>Deep (depth 12)</option>
                <option value={14}>Strong (depth 14)</option>
              </select>
            </div>
          )}

          {/* 4. Opening bar */}
          <div className="review-opening-bar">
            <span className="review-opening-name">
              {opening ? `${opening.eco} · ${opening.name}` : 'Starting Position'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Link to="/learn/openings" className="review-icon-btn" title="Open in Openings" aria-label="Open in Openings">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M4 4h16v16H4V4zm2 2v12h12V6H6zm4 2h4v2h-4V8zm-1 3h6v2H9v-2zm0 3h6v2H9v-2z" />
                </svg>
              </Link>
              <Link to="/analysis" className="review-icon-btn" title="Open Analysis Board" aria-label="Open Analysis Board">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <polygon points="10,14 12,8 14,10 12,16" fill="currentColor" />
                </svg>
              </Link>
            </div>
          </div>

          {/* 5. Main scrollable body */}
          <div className="review-body">
            {subTab === 'moves' && (
              <>
                {movePairs.length === 0 ? (
                  <p style={{ padding: '1rem', margin: 0, color: 'var(--text-muted)' }}>No moves in this game.</p>
                ) : (
                  movePairs.map((pair) => {
                    const wCls = analysisOn ? classificationStyle(pair.white?.classification) : null;
                    const bCls = analysisOn ? classificationStyle(pair.black?.classification) : null;
                    const wTime = formatMoveTime(pair.white?.time_spent_ms);
                    const bTime = formatMoveTime(pair.black?.time_spent_ms);

                    return (
                      <div key={pair.moveNumber} className="review-move-row">
                        <span className="review-move-num">{pair.moveNumber}.</span>

                        <button
                          type="button"
                          ref={ply === pair.whitePly ? activeMoveRef : null}
                          className={`review-move-cell ${ply === pair.whitePly ? 'active' : ''}`}
                          onClick={() => {
                            setAutoplay(false);
                            setPly(pair.whitePly);
                          }}
                        >
                          {wCls && (
                            <span style={{ color: wCls.color, fontSize: '0.72rem', fontWeight: 900 }} title={pair.white.classification}>
                              {wCls.symbol}
                            </span>
                          )}
                          <span>{formatMoveFigurine(pair.white.san, true)}</span>
                        </button>

                        {pair.black ? (
                          <button
                            type="button"
                            ref={ply === pair.blackPly ? activeMoveRef : null}
                            className={`review-move-cell ${ply === pair.blackPly ? 'active' : ''}`}
                            onClick={() => {
                              setAutoplay(false);
                              setPly(pair.blackPly);
                            }}
                          >
                            {bCls && (
                              <span style={{ color: bCls.color, fontSize: '0.72rem', fontWeight: 900 }} title={pair.black.classification}>
                                {bCls.symbol}
                              </span>
                            )}
                            <span>{formatMoveFigurine(pair.black.san, false)}</span>
                          </button>
                        ) : (
                          <span />
                        )}

                        <div className="review-time-col">
                          {wTime && (
                            <span className="review-time-line">
                              <span className="review-time-bar" />
                              <span>{wTime}</span>
                            </span>
                          )}
                          {bTime && (
                            <span className="review-time-line">
                              <span className="review-time-bar black" />
                              <span>{bTime}</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}

                {coachNote && (
                  <div style={{ margin: '0.5rem 0.65rem', padding: '0.55rem 0.7rem', borderRadius: 8, background: 'var(--bg-surface-2)', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    <strong style={{ color: 'var(--text-primary)' }}>Coach:</strong> {coachNote}
                  </div>
                )}

                {isMistake && review && (
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', padding: '0 0.65rem 0.65rem' }}>
                    <button type="button" className="btn btn-secondary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={() => setShowBest((v) => !v)}>
                      {showBest ? 'Hide Best Move' : 'Show Best Move'}
                    </button>
                    <button type="button" className="btn btn-primary" style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }} onClick={() => { setRetrying((r) => !r); setRetryFeedback(''); }}>
                      {retrying ? 'Cancel Retry' : 'Retry'}
                    </button>
                  </div>
                )}
              </>
            )}

            {subTab === 'info' && (
              <div>
                <div style={{ padding: '0.75rem', borderBottom: '1px solid var(--border)', display: 'grid', gap: '0.35rem', fontSize: '0.88rem' }}>
                  <strong>{id === 'local' ? `${game.id} Game` : `Game #${game.id}`}</strong>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    White: <strong style={{ color: 'var(--text-primary)' }}>{game.white_username || 'White'}</strong>
                    {review ? ` · ${review.white_accuracy.toFixed(1)}%` : ''}
                  </div>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    Black: <strong style={{ color: 'var(--text-primary)' }}>{game.black_username || 'Black'}</strong>
                    {review ? ` · ${review.black_accuracy.toFixed(1)}%` : ''}
                  </div>
                  {game.result && (
                    <div style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                      Result: {game.result} {game.termination ? `(${game.termination.replace(/_/g, ' ')})` : ''}
                    </div>
                  )}
                </div>

                {review && <EvalGraph series={review.eval_series} selected={ply} onSelect={setPly} />}

                {review ? (
                  <div style={{ padding: '0.75rem', display: 'grid', gap: '0.65rem', fontSize: '0.84rem' }}>
                    <div>
                      <strong>Verdict</strong>
                      <p style={{ margin: '0.25rem 0 0', color: 'var(--text-secondary)' }}>{verdict}</p>
                    </div>
                    <div style={{ color: 'var(--text-secondary)', display: 'grid', gap: '0.25rem' }}>
                      <div><strong>White:</strong> {Object.entries(whiteCounts).map(([l, n]) => `${l}: ${n}`).join(' · ') || '—'}</div>
                      <div><strong>Black:</strong> {Object.entries(blackCounts).map(([l, n]) => `${l}: ${n}`).join(' · ') || '—'}</div>
                    </div>
                    <div aria-label="Move classification legend" style={{ borderTop: '1px solid var(--border)', paddingTop: '0.55rem' }}>
                      <strong>Legend</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem 0.75rem', marginTop: '0.4rem' }}>
                        {classificationLabels.map((label) => {
                          const style = classificationStyle(label);
                          return (
                            <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.28rem', fontSize: '0.78rem' }}>
                              <span style={{ background: style.color, color: '#fff', borderRadius: '50%', width: 19, height: 19, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: '0.66rem' }}>
                                {style.symbol}
                              </span>
                              {label}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p style={{ padding: '0.75rem', margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
                    Click <strong>Game Review</strong> below to analyze accuracy and move classifications.
                  </p>
                )}
              </div>
            )}

            {subTab === 'openings' && (
              <div style={{ padding: '0.85rem', display: 'grid', gap: '0.65rem' }}>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Detected Opening</div>
                  <strong style={{ fontSize: '1.05rem' }}>
                    {opening ? `${opening.eco} · ${opening.name}` : 'Starting Position'}
                  </strong>
                </div>
                <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  Practice popular opening lines with step-by-step explanations and play directly with your coach.
                </p>
                <Link to="/learn/openings" className="btn btn-secondary" style={{ width: 'fit-content' }}>
                  Explore Openings
                </Link>
              </div>
            )}
          </div>

          {/* 6. Footer: Summary badges, CTA, action buttons, transport, utility row */}
          <div className="review-footer">
            {running ? (
              <div role="status" aria-live="polite" style={{ display: 'grid', gap: '0.35rem', textAlign: 'center', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                <span>Analyzing... ({progress} / {positions.length})</span>
                <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-input)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${positions.length > 0 ? Math.round((progress / positions.length) * 100) : 0}%`,
                      height: '100%',
                      background: 'var(--accent)',
                      transition: 'width 0.2s ease',
                    }}
                  />
                </div>
              </div>
            ) : review && summaryBadges.length > 0 ? (
              <div className="review-summary-strip">
                {summaryBadges.map((badge) => (
                  <span key={badge.key} className="review-summary-pill" style={{ color: badge.color }}>
                    <span className="review-summary-dot" style={{ background: badge.color }}>
                      <BadgeGlyph badge={badge} />
                    </span>
                    <span>{badge.count} {badge.label}</span>
                  </span>
                ))}
              </div>
            ) : null}

            <button
              type="button"
              className="review-cta-btn"
              disabled={!running && !review && !canAnalyze}
              onClick={() => {
                if (running) cancel();
                else if (review) setSubTab('info');
                else start();
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="10.5" fill="#fff" />
                <path
                  d="M12 5.4l2 4.1 4.5.7-3.25 3.1.8 4.45L12 15.6l-4.05 2.15.8-4.45L5.5 10.2 10 9.5l2-4.1z"
                  fill="#81b64c"
                />
              </svg>
              <span>{running ? 'Cancel Review' : 'Game Review'}</span>
            </button>

            <div className="review-secondary-row">
              <Link to="/play" className="review-tool-btn" aria-label="New Game" title="New Game">
                +
              </Link>
              <button
                type="button"
                className="review-tool-btn"
                aria-label={isMistake && review ? 'Retry mistake' : 'Re-run analysis'}
                title={isMistake && review ? 'Retry mistake' : 'Re-run analysis'}
                disabled={!canAnalyze || running}
                onClick={() => {
                  if (isMistake && review) {
                    setRetrying((r) => !r);
                    setRetryFeedback('');
                  } else {
                    start();
                  }
                }}
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
                  <path d="M21 3v5h-5" />
                </svg>
              </button>
            </div>

            <div className="review-transport">
              <button type="button" className="review-tool-btn" aria-label="Start position" disabled={ply <= 0} onClick={() => { setAutoplay(false); setPly(0); }}>
                |&lt;
              </button>
              <button type="button" className="review-tool-btn" aria-label="Previous move" disabled={ply <= 0} onClick={() => { setAutoplay(false); setPly((p) => Math.max(0, p - 1)); }}>
                &lt;
              </button>
              <button type="button" className="review-tool-btn" aria-label={autoplay ? 'Pause replay' : 'Play moves'} disabled={maxPly === 0} onClick={() => setAutoplay((a) => !a)}>
                {autoplay ? '⏸' : '▶'}
              </button>
              <button type="button" className="review-tool-btn" aria-label="Next move" disabled={ply >= maxPly} onClick={() => { setAutoplay(false); setPly((p) => Math.min(maxPly, p + 1)); }}>
                &gt;
              </button>
              <button type="button" className="review-tool-btn" aria-label="End position" disabled={ply >= maxPly} onClick={() => { setAutoplay(false); setPly(maxPly); }}>
                &gt;|
              </button>
            </div>

            <div className="review-utility-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                <button type="button" className="review-icon-btn" onClick={handleCopyPgn} title={copyMsg || 'Copy PGN'} aria-label="Copy PGN">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="18" cy="5" r="3" />
                    <circle cx="6" cy="12" r="3" />
                    <circle cx="18" cy="19" r="3" />
                    <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
                  </svg>
                </button>
                {id !== 'local' && (
                  <Link to={`/game/${id}/replay`} className="review-icon-btn" title="Open replay" aria-label="Open replay">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                      <rect x="3" y="4" width="14" height="14" rx="2" />
                      <path d="M17 8h4v12H9v-4" />
                    </svg>
                  </Link>
                )}
                <button
                  type="button"
                  className={`review-icon-btn ${showEvalBar ? 'active' : ''}`}
                  onClick={() => setShowEvalBar((v) => !v)}
                  title="Toggle evaluation bar"
                  aria-label="Toggle evaluation bar"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="4" y="4" width="16" height="16" rx="2" />
                    <path d="M4 12h16M12 4v16" />
                  </svg>
                </button>
                <button
                  type="button"
                  className={`review-icon-btn ${showBest ? 'active' : ''}`}
                  onClick={() => setShowBest((v) => !v)}
                  title="Toggle best move arrow"
                  aria-label="Toggle best move arrow"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M21 21l-4.35-4.35" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {copyMsg && <span style={{ fontSize: '0.76rem', color: 'var(--accent)', fontWeight: 700 }}>{copyMsg}</span>}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                <button
                  type="button"
                  className="review-icon-btn"
                  onClick={() => {
                    setAutoplay(false);
                    setPly(0);
                    setRetrying(false);
                    setRetryFeedback('');
                  }}
                  title="Reset to start"
                  aria-label="Reset to start"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" strokeLinecap="round" />
                    <path d="M3 3v5h5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
                <button
                  type="button"
                  className="review-icon-btn"
                  onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}
                  title="Flip board"
                  aria-label="Flip board"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M7 4v16M7 4L3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
