import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import { GameHistoryTable } from '../components/chess/GameHistoryTable.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const LESSON_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 4 5';

const BOARD_LIGHT = { backgroundColor: '#ebecd0' };
const BOARD_DARK = { backgroundColor: '#779556' };

export function HomePage() {
  const { user, ratings } = useAuth();
  const navigate = useNavigate();

  const [selectedQuick, setSelectedQuick] = useState('10 min');
  const [puzzleStats, setPuzzleStats] = useState(null);
  const [dailyPuzzle, setDailyPuzzle] = useState(null);
  const [recentGames, setRecentGames] = useState([]);
  const [ratingDeltas, setRatingDeltas] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.username) return;
    let active = true;
    setLoading(true);

    Promise.allSettled([
      apiFetch('/api/puzzles/stats'),
      apiFetch('/api/puzzles/daily'),
      apiFetch(`/api/games/archive?username=${encodeURIComponent(user.username)}&limit=5`),
      apiFetch(`/api/users/${encodeURIComponent(user.username)}/rating-history`),
    ])
      .then(([pStatsRes, dailyRes, archRes, histRes]) => {
        if (!active) return;
        if (pStatsRes.status === 'fulfilled') setPuzzleStats(pStatsRes.value);
        if (dailyRes.status === 'fulfilled') setDailyPuzzle(dailyRes.value?.puzzle || null);
        if (archRes.status === 'fulfilled') setRecentGames(archRes.value?.items || []);
        if (histRes.status === 'fulfilled') {
          const deltas = {};
          for (const h of histRes.value?.history || []) {
            deltas[h.category] = h.rating_after - h.rating_before;
          }
          setRatingDeltas(deltas);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.username]);

  const ratingCards = useMemo(() => {
    const order = ['rapid', 'blitz', 'bullet', 'puzzle'];
    const byCat = Object.fromEntries(ratings.map((r) => [r.category, r.rating]));
    return order.map((cat) => ({
      category: cat,
      rating: byCat[cat] ?? 1200,
      delta: ratingDeltas[cat] ?? null,
    }));
  }, [ratings, ratingDeltas]);

  return (
    <div className="dash-stack">
      {/* 1. Slim Header */}
      <header className="dash-header">
        <div className="dash-user">
          <Avatar url={user.avatar_url} name={user.username} size={36} shape="square" />
          <span className="dash-username">{user.username}</span>
          {user.country_code && (
            <span
              className={`fi fi-${user.country_code.toLowerCase()}`}
              title={user.country_code.toUpperCase()}
              aria-label={user.country_code.toUpperCase()}
            />
          )}
        </div>
        <div className="dash-streak">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="#f59e0b"
            aria-hidden="true"
          >
            <path d="M12 2c.5 3.5-2 5.5-2 8.5 0 1.5 1 2.5 2.2 2.5 1.5 0 2.3-1.4 2.3-3.2 2.2 1.6 3.5 4 3.5 6.4 0 3.3-2.7 5.8-6 5.8s-6-2.5-6-5.8c0-3.4 2.4-6.8 6-14.2z" />
          </svg>
          <span>{user.streak_days ?? 0} Day Streak</span>
        </div>
      </header>

      {/* 2. Full-width 4-column Hero Panel */}
      <section className="hero-panel" aria-label="Quick actions">
        <div className="hero-grid">
          {/* Column A: Play Online */}
          <div className="hero-col">
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <h2 className="hero-col-title">Play Online</h2>
              <div className="tc-row" role="group" aria-label="Time controls">
                {['10 min', '1 min', '3+2'].map((tc) => (
                  <button
                    key={tc}
                    type="button"
                    className={`tc-btn ${selectedQuick === tc ? 'selected' : ''}`}
                    onClick={() => setSelectedQuick(tc)}
                  >
                    {tc}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-primary hero-start-btn"
                onClick={() => navigate('/play/online')}
              >
                Start Game
              </button>
            </div>

            <div style={{ display: 'grid', gap: '0.5rem' }}>
              <Link to="/play/online" className="btn btn-secondary hero-stack-btn">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#81b64c" strokeWidth="2" aria-hidden="true">
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>
                <span>Play Online</span>
              </Link>
              <button
                type="button"
                disabled
                className="btn btn-secondary hero-stack-btn"
                title="Tournaments — Coming soon"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fbbf24" strokeWidth="2" aria-hidden="true">
                  <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M6 4h12v6a6 6 0 0 1-12 0V4zM9 20h6M12 16v4" />
                </svg>
                <span>Tournaments · Coming soon</span>
              </button>
              <button
                type="button"
                disabled
                className="btn btn-secondary hero-stack-btn"
                title="Play Coach — Coming soon"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                </svg>
                <span>Play Coach · Coming soon</span>
              </button>
              <Link to="/friends" className="btn btn-secondary hero-stack-btn">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#34d399" strokeWidth="2" aria-hidden="true">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                <span>Play a Friend</span>
              </Link>
            </div>
          </div>

          {/* Column B: Puzzles */}
          <div className="hero-col">
            <div className="hero-board-wrap">
              <Chessboard
                id="hero-puzzles-board"
                position={dailyPuzzle?.fen || START_FEN}
                arePiecesDraggable={false}
                showBoardNotation={false}
                customLightSquareStyle={BOARD_LIGHT}
                customDarkSquareStyle={BOARD_DARK}
              />
            </div>
            <div className="hero-meta-row">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" aria-hidden="true">
                <path d="M19.4 7.8a1 1 0 0 0 .3.9l1.6 1.6a2.4 2.4 0 0 1 0 3.4l-1.6 1.6a1 1 0 0 1-.9.3" />
                <rect x="4" y="4" width="16" height="16" rx="3" />
              </svg>
              <span>
                Rating <strong>{puzzleStats?.puzzleRating ?? 1200}</strong> · Streak{' '}
                <strong>{puzzleStats?.currentDailyStreak ?? 0}d</strong>
              </span>
            </div>
            <Link to="/puzzles" className="btn btn-secondary" style={{ width: '100%' }}>
              Solve Puzzles
            </Link>
          </div>

          {/* Column C: Lessons */}
          <div className="hero-col">
            <div className="hero-board-wrap">
              <Chessboard
                id="hero-lessons-board"
                position={LESSON_FEN}
                arePiecesDraggable={false}
                showBoardNotation={false}
                customLightSquareStyle={BOARD_LIGHT}
                customDarkSquareStyle={BOARD_DARK}
              />
            </div>
            <div className="hero-meta-row">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2" aria-hidden="true">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
              <span>Lessons · Coming soon</span>
            </div>
            <button
              type="button"
              disabled
              className="btn btn-secondary"
              style={{ width: '100%' }}
              title="Lessons — Coming soon"
            >
              Next Lesson · Coming soon
            </button>
          </div>

          {/* Column D: Bots */}
          <div className="hero-col">
            <div className="hero-board-wrap">
              <Chessboard
                id="hero-bots-board"
                position={START_FEN}
                arePiecesDraggable={false}
                showBoardNotation={false}
                customLightSquareStyle={BOARD_LIGHT}
                customDarkSquareStyle={BOARD_DARK}
              />
            </div>
            <div className="hero-meta-row">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#a78bfa" strokeWidth="2" aria-hidden="true">
                <rect x="4" y="8" width="16" height="12" rx="2" />
                <path d="M12 2v6M9 14h.01M15 14h.01" />
              </svg>
              <span>KnightBot (700)</span>
            </div>
            <Link to="/play/computer" className="btn btn-secondary" style={{ width: '100%' }}>
              Play Bots
            </Link>
          </div>
        </div>
      </section>

      {/* 3. Compact Ratings Row */}
      <section className="ratings-row" aria-label="Ratings">
        {ratingCards.map((r) => (
          <div key={r.category} className="card rating-pill">
            <span className="stat-label" style={{ margin: 0 }}>{r.category}</span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
              <span className="stat-value" style={{ fontSize: '1.25rem' }}>
                {r.rating}
              </span>
              {r.delta !== null && r.delta !== 0 && (
                <span
                  style={{
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    color: r.delta > 0 ? 'var(--accent)' : 'var(--danger)',
                  }}
                >
                  {r.delta > 0 ? `+${r.delta}` : r.delta}
                </span>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* 6. Recent Games (full width) */}
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Last 5 Games</h2>
          <Link to={`/games/archive?username=${encodeURIComponent(user.username)}`}>
            Full Archive
          </Link>
        </div>
        {loading ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Loading games...</p>
        ) : recentGames.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No completed games yet. Start a live or bot game!
          </p>
        ) : (
          <GameHistoryTable games={recentGames} />
        )}
      </section>
    </div>
  );
}
