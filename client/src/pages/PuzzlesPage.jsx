import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { apiFetch } from '../api/client.js';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { findCheckSquare } from '../hooks/useChessGame.js';
import { playChessSound } from '../utils/chessSounds.js';
import {
  formatMoveUci,
  initialPuzzleState,
  puzzleReducer,
} from '../utils/puzzleStateMachine.js';

function uciListToSan(startFen, uciList) {
  if (!startFen || !Array.isArray(uciList) || uciList.length === 0) return [];
  try {
    const c = new Chess(startFen);
    const sans = [];
    for (const uci of uciList) {
      const m = c.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci.length > 4 ? uci[4] : undefined,
      });
      if (m) sans.push(m.san);
    }
    return sans;
  } catch {
    return uciList;
  }
}

function shiftDate(dateStr, deltaDays) {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

const STATUS_BADGE = {
  loading: { label: 'Loading...', bg: 'var(--bg-surface-2)', color: 'var(--text-secondary)' },
  playing: { label: 'Your turn', bg: 'var(--bg-surface-2)', color: 'var(--text-primary)' },
  awaiting: { label: 'Checking...', bg: 'var(--bg-surface-2)', color: 'var(--text-secondary)' },
  correct: { label: 'Correct!', bg: 'var(--success-bg)', color: '#d6f0b8' },
  solved: { label: 'Puzzle Solved!', bg: 'var(--success-bg)', color: '#d6f0b8' },
  failed: { label: 'Incorrect', bg: 'var(--danger-bg)', color: '#ffb8ae' },
  error: { label: 'Error', bg: 'var(--danger-bg)', color: '#ffb8ae' },
};

export function PuzzlesPage({ mode = 'rated' }) {
  const { user, preferences, refreshMe } = useAuth();
  const soundEnabled = preferences ? Boolean(preferences.play_sounds) : true;

  const [state, dispatch] = useReducer(puzzleReducer, initialPuzzleState);
  const [dailyDate, setDailyDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [stats, setStats] = useState(null);
  const [practiceRetry, setPracticeRetry] = useState(false);

  const loadStats = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiFetch('/api/puzzles/stats');
      setStats(data);
    } catch {
      // ignore
    }
  }, [user]);

  const loadPuzzle = useCallback(
    async (targetDate = null) => {
      dispatch({ type: 'LOAD_START' });
      setPracticeRetry(false);
      try {
        const url =
          mode === 'daily'
            ? targetDate
              ? `/api/puzzles/daily?date=${encodeURIComponent(targetDate)}`
              : '/api/puzzles/daily'
            : '/api/puzzles/next';
        const data = await apiFetch(url);
        const p = data.puzzle;
        if (p.daily_date) setDailyDate(p.daily_date);
        if (data.alreadySolved) {
          const delta =
            data.ratingBefore != null && data.ratingAfter != null
              ? data.ratingAfter - data.ratingBefore
              : null;
          dispatch({ type: 'LOAD_SUCCESS', puzzle: p });
          dispatch({
            type: 'MOVE_SOLVED',
            fen: p.fen,
            lastMove: p.lastMove,
            usedHint: false,
            ratingBefore: data.ratingBefore,
            ratingAfter: data.ratingAfter,
            ratingDelta: delta,
            themes: data.themes || [],
            solution: data.solution || [],
            solutionSan: data.solution || [],
          });
        } else {
          dispatch({ type: 'LOAD_SUCCESS', puzzle: p });
        }
      } catch (err) {
        dispatch({ type: 'LOAD_ERROR', error: err.message || 'Could not load puzzle.' });
      }
    },
    [mode]
  );

  useEffect(() => {
    loadPuzzle();
  }, [loadPuzzle]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const chess = useMemo(() => (state.fen ? new Chess(state.fen) : new Chess()), [state.fen]);

  const getLegalTargets = useCallback(
    (sq) => {
      const list = chess.moves({ square: sq, verbose: true });
      return list.map((m) => ({
        square: m.to,
        isCapture: Boolean(m.captured),
        isPromotion: Boolean(m.promotion),
      }));
    },
    [chess]
  );

  const isPromotionMove = useCallback(
    (from, to) => {
      const list = chess.moves({ square: from, verbose: true });
      return list.some((m) => m.to === to && Boolean(m.promotion));
    },
    [chess]
  );

  const handleMove = (from, to, promotion) => {
    if (state.status !== 'playing' || !state.puzzle) return false;

    const uci = formatMoveUci(from, to, promotion);
    const localChess = new Chess(state.fen);
    let moved;
    try {
      moved = localChess.move({ from, to, promotion });
    } catch {
      return false;
    }

    // Practice retry mode after failure: check against revealed solution locally
    if (practiceRetry) {
      const expected = state.solution[0];
      if (uci.toLowerCase() === expected?.toLowerCase()) {
        dispatch({
          type: 'MOVE_SOLVED',
          fen: localChess.fen(),
          lastMove: { from: moved.from, to: moved.to },
          usedHint: false,
          ratingDelta: state.ratingDelta,
          themes: state.themes,
          solution: state.solution,
        });
        playChessSound('end', soundEnabled);
        return true;
      }
      dispatch({
        type: 'MOVE_INCORRECT',
        ratingDelta: state.ratingDelta,
        themes: state.themes,
        solution: state.solution,
      });
      return false;
    }

    // Lock board while awaiting server verification; do NOT keep move locally yet
    dispatch({ type: 'SUBMIT_MOVE' });

    apiFetch(`/api/puzzles/${encodeURIComponent(state.puzzle.id)}/move`, {
      method: 'POST',
      body: JSON.stringify({ uci }),
    })
      .then((res) => {
        const delta =
          res.ratingBefore != null && res.ratingAfter != null
            ? res.ratingAfter - res.ratingBefore
            : null;

        if (!res.correct) {
          dispatch({
            type: 'MOVE_INCORRECT',
            ratingBefore: res.ratingBefore,
            ratingAfter: res.ratingAfter,
            ratingDelta: delta,
            themes: res.themes,
            solution: res.solution,
            solutionSan: uciListToSan(state.puzzle.fen, res.solution),
          });
          if (delta != null) {
            refreshMe();
            loadStats();
          }
          playChessSound('end', soundEnabled);
          return;
        }

        if (res.done) {
          dispatch({
            type: 'MOVE_SOLVED',
            fen: localChess.fen(),
            lastMove: { from: moved.from, to: moved.to },
            usedHint: Boolean(res.usedHint),
            ratingBefore: res.ratingBefore,
            ratingAfter: res.ratingAfter,
            ratingDelta: delta,
            themes: res.themes,
            solution: res.solution,
            solutionSan: uciListToSan(state.puzzle.fen, res.solution),
          });
          if (delta != null) {
            refreshMe();
            loadStats();
          }
          playChessSound('end', soundEnabled);
          return;
        }

        // Correct move, puzzle continues with opponent reply
        dispatch({
          type: 'MOVE_CORRECT_CONTINUE',
          fen: localChess.fen(),
          lastMove: { from: moved.from, to: moved.to },
        });
        playChessSound(moved.captured ? 'capture' : 'move', soundEnabled);

        if (res.opponentMove) {
          setTimeout(() => {
            const nextChess = new Chess(localChess.fen());
            const reply = nextChess.move({
              from: res.opponentMove.from,
              to: res.opponentMove.to,
              promotion: res.opponentMove.promotion,
            });
            dispatch({
              type: 'OPPONENT_REPLY',
              fen: nextChess.fen(),
              lastMove: { from: reply.from, to: reply.to },
            });
            playChessSound(reply.captured ? 'capture' : 'move', soundEnabled);
          }, 300);
        }
      })
      .catch((err) => {
        dispatch({
          type: 'MOVE_REQUEST_ERROR',
          error: err.message || 'Move request failed.',
        });
      });

    // Return false so react-chessboard snaps back until server confirms the move
    return false;
  };

  const handleHint = async () => {
    if (state.status !== 'playing' || !state.puzzle || practiceRetry) return;
    try {
      const data = await apiFetch(`/api/puzzles/${encodeURIComponent(state.puzzle.id)}/hint`, {
        method: 'POST',
      });
      dispatch({ type: 'SET_HINT', from: data.from });
    } catch (err) {
      dispatch({
        type: 'MOVE_REQUEST_ERROR',
        error: err.message || 'Hint unavailable.',
      });
    }
  };

  const handleRetry = () => {
    setPracticeRetry(true);
    dispatch({ type: 'RETRY_LOCAL' });
  };

  const orientation = state.puzzle?.sideToMove === 'b' ? 'black' : 'white';
  const sideLabel = state.puzzle?.sideToMove === 'b' ? 'Black' : 'White';
  const badge = STATUS_BADGE[state.status] || STATUS_BADGE.playing;

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>
          {mode === 'daily' ? `Daily Puzzle (${dailyDate})` : 'Rated Puzzles'}
        </h1>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link
            to="/puzzles"
            className={`btn ${mode === 'rated' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Rated
          </Link>
          <Link
            to="/puzzles/daily"
            className={`btn ${mode === 'daily' ? 'btn-primary' : 'btn-secondary'}`}
          >
            Daily
          </Link>
        </div>
      </div>

      {state.status === 'loading' ? (
        <div className="card">Loading puzzle...</div>
      ) : state.status === 'error' ? (
        <div className="card">
          <p className="alert alert-error">{state.error}</p>
          {mode === 'daily' && (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => loadPuzzle(shiftDate(dailyDate, -1))}
              >
                Previous Day
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => loadPuzzle(shiftDate(dailyDate, 1))}
              >
                Next Day
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="board-layout">
          <GameBoard
            fen={state.fen}
            turn={chess.turn()}
            orientation={orientation}
            lastMove={state.lastMove}
            checkSquare={findCheckSquare(chess)}
            hintSquare={state.hintSquare}
            readOnly={state.status !== 'playing'}
            preferences={preferences}
            getLegalTargets={getLegalTargets}
            isPromotionMove={isPromotionMove}
            onMove={handleMove}
          />

          <div className="grid" style={{ gap: '1rem' }}>
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <span
                  role="status"
                  style={{
                    padding: '0.3rem 0.65rem',
                    borderRadius: 'var(--radius)',
                    background: badge.bg,
                    color: badge.color,
                    fontWeight: 700,
                  }}
                >
                  {state.status === 'playing'
                    ? `${badge.label} (${sideLabel} to move)`
                    : badge.label}
                </span>
                <span style={{ color: 'var(--text-secondary)' }}>
                  Puzzle Rating: {state.puzzle?.rating}
                </span>
              </div>

              {state.feedback && (
                <p style={{ margin: '0.75rem 0 0', color: 'var(--text-secondary)' }}>
                  {state.feedback}
                  {state.ratingBefore != null && state.ratingAfter != null && (
                    <strong
                      style={{
                        marginLeft: '0.5rem',
                        color: state.ratingDelta >= 0 ? 'var(--accent)' : 'var(--danger)',
                      }}
                    >
                      ({state.ratingBefore} → {state.ratingAfter},{' '}
                      {state.ratingDelta >= 0 ? `+${state.ratingDelta}` : state.ratingDelta})
                    </strong>
                  )}
                </p>
              )}

              {state.error && (
                <div className="alert alert-error" role="alert" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
                  {state.error}
                </div>
              )}
            </div>

            <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {state.status === 'playing' && !practiceRetry && (
                <button type="button" className="btn btn-secondary" onClick={handleHint}>
                  Hint
                </button>
              )}

              {state.status === 'failed' && (
                <button type="button" className="btn btn-secondary" onClick={handleRetry}>
                  Retry
                </button>
              )}

              {(state.status === 'solved' || state.status === 'failed') && mode === 'rated' && (
                <button type="button" className="btn btn-primary" onClick={() => loadPuzzle()}>
                  Next Puzzle
                </button>
              )}

              {mode === 'daily' && (
                <>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      const prev = shiftDate(dailyDate, -1);
                      setDailyDate(prev);
                      loadPuzzle(prev);
                    }}
                  >
                    Previous Day
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      const next = shiftDate(dailyDate, 1);
                      setDailyDate(next);
                      loadPuzzle(next);
                    }}
                  >
                    Next Day
                  </button>
                </>
              )}
            </div>

            {(state.status === 'solved' || state.status === 'failed') && (
              <div className="card">
                <div className="stat-label" style={{ marginBottom: '0.4rem' }}>
                  Solution (SAN)
                </div>
                <p style={{ margin: '0 0 0.75rem', fontFamily: 'monospace' }}>
                  {(state.solutionSan?.length ? state.solutionSan : state.solution).join(' ')}
                </p>
                {state.themes.length > 0 && (
                  <>
                    <div className="stat-label" style={{ marginBottom: '0.4rem' }}>
                      Themes
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                      {state.themes.map((t) => (
                        <span key={t} className="badge-soon">
                          {t}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {stats && (
              <div className="grid grid-2" style={{ gap: '0.75rem' }}>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div className="stat-label">Puzzle Rating</div>
                  <div className="stat-value" style={{ fontSize: '1.25rem' }}>{stats.puzzleRating}</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div className="stat-label">Solved</div>
                  <div className="stat-value" style={{ fontSize: '1.25rem' }}>
                    {stats.solvedCount} / {stats.totalAttempts}
                  </div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div className="stat-label">Daily Streak</div>
                  <div className="stat-value" style={{ fontSize: '1.25rem' }}>{stats.currentDailyStreak} days</div>
                </div>
                <div className="card" style={{ padding: '0.75rem' }}>
                  <div className="stat-label">Best Theme</div>
                  <div style={{ fontWeight: 700, marginTop: '0.25rem', fontSize: '0.92rem' }}>
                    {stats.bestTheme ? `${stats.bestTheme.name} (${stats.bestTheme.success_rate}%)` : '—'}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
