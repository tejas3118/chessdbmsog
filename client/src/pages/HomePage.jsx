import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export function HomePage() {
  const { user, ratings } = useAuth();
  const navigate = useNavigate();

  const [selectedQuick, setSelectedQuick] = useState('10 min');
  const [puzzleStats, setPuzzleStats] = useState(null);
  const [dailyPuzzle, setDailyPuzzle] = useState(null);
  const [recentGames, setRecentGames] = useState([]);
  const [friends, setFriends] = useState([]);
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
      apiFetch('/api/friends'),
      apiFetch(`/api/users/${encodeURIComponent(user.username)}/rating-history`),
    ])
      .then(([pStatsRes, dailyRes, archRes, friendsRes, histRes]) => {
        if (!active) return;
        if (pStatsRes.status === 'fulfilled') setPuzzleStats(pStatsRes.value);
        if (dailyRes.status === 'fulfilled') setDailyPuzzle(dailyRes.value?.puzzle || null);
        if (archRes.status === 'fulfilled') setRecentGames(archRes.value?.items || []);
        if (friendsRes.status === 'fulfilled') setFriends(friendsRes.value?.friends || []);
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

  const onlineFriends = useMemo(() => friends.filter((f) => f.online), [friends]);

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ margin: '0 0 0.2rem', fontSize: '1.35rem' }}>
            Welcome back, {user.display_name}
          </h1>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            @{user.username} · Ad-free chess powered by SQLite
          </p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="stat-label">Daily Streak</div>
          <div className="stat-value" style={{ fontSize: '1.35rem' }}>
            {user.streak_days} days
          </div>
        </div>
      </section>

      <div className="home-grid">
        {/* Left Column: Play + Last 5 Games */}
        <div className="grid" style={{ gap: '1.25rem' }}>
          <section className="card">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>Play Chess</h2>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <div style={{ width: 150, height: 150, flexShrink: 0 }}>
                <Chessboard
                  id="home-play-preview"
                  position={START_FEN}
                  boardWidth={150}
                  arePiecesDraggable={false}
                  showBoardNotation={false}
                />
              </div>
              <div style={{ flex: 1, minWidth: 180, display: 'grid', gap: '0.6rem' }}>
                <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                  {['1 min', '3+2', '10 min'].map((tc) => (
                    <button
                      key={tc}
                      type="button"
                      className={`btn ${selectedQuick === tc ? 'btn-primary' : 'btn-secondary'}`}
                      style={{ padding: '0.35rem 0.65rem', fontSize: '0.85rem' }}
                      onClick={() => setSelectedQuick(tc)}
                    >
                      {tc}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => navigate('/play')}
                >
                  Start Game ({selectedQuick})
                </button>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <Link to="/play/computer" className="btn btn-secondary" style={{ fontSize: '0.85rem' }}>
                    Play Bots
                  </Link>
                  <Link to="/friends" className="btn btn-secondary" style={{ fontSize: '0.85rem' }}>
                    Play a Friend
                  </Link>
                </div>
              </div>
            </div>
          </section>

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
              <div className="grid" style={{ gap: '0.5rem' }}>
                {recentGames.map((g) => (
                  <div
                    key={g.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.5rem 0.7rem',
                      background: 'var(--bg-surface-2)',
                      borderRadius: 'var(--radius)',
                      gap: '0.5rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: '0.9rem' }}>
                      <strong
                        style={{
                          textTransform: 'uppercase',
                          marginRight: '0.45rem',
                          color:
                            g.user_result === 'win'
                              ? 'var(--accent)'
                              : g.user_result === 'loss'
                              ? 'var(--danger)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        {g.user_result}
                      </strong>
                      <span>vs {g.opponent_name}</span>
                      <span style={{ color: 'var(--text-muted)', marginLeft: '0.4rem' }}>
                        · {g.time_control_label}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <Link
                        to={`/game/${g.id}/review`}
                        className="btn btn-secondary"
                        style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                      >
                        Review
                      </Link>
                      <Link
                        to={`/game/${g.id}/replay`}
                        className="btn btn-secondary"
                        style={{ padding: '0.25rem 0.55rem', fontSize: '0.8rem' }}
                      >
                        Replay
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Ratings + Puzzles + Daily + Online Friends */}
        <div className="grid" style={{ gap: '1.25rem' }}>
          <section className="grid grid-2" style={{ gap: '0.75rem' }}>
            {ratingCards.map((r) => (
              <div key={r.category} className="card" style={{ padding: '0.85rem' }}>
                <div className="stat-label">{r.category}</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
                  <span className="stat-value" style={{ fontSize: '1.35rem' }}>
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

          <section className="grid grid-2" style={{ gap: '0.75rem' }}>
            <div className="card">
              <h3 style={{ margin: '0 0 0.4rem', fontSize: '1rem' }}>Puzzles</h3>
              <p style={{ margin: '0 0 0.65rem', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                Rating: <strong>{puzzleStats?.puzzleRating ?? 1200}</strong> · Streak:{' '}
                <strong>{puzzleStats?.currentDailyStreak ?? 0}d</strong>
              </p>
              <Link to="/puzzles" className="btn btn-primary" style={{ fontSize: '0.85rem' }}>
                Solve Puzzles
              </Link>
            </div>

            <div className="card">
              <h3 style={{ margin: '0 0 0.4rem', fontSize: '1rem' }}>Daily Puzzle</h3>
              {dailyPuzzle ? (
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                  <div style={{ width: 84, height: 84, flexShrink: 0 }}>
                    <Chessboard
                      id="home-daily-preview"
                      position={dailyPuzzle.fen}
                      boardWidth={84}
                      arePiecesDraggable={false}
                      showBoardNotation={false}
                    />
                  </div>
                  <Link to="/puzzles/daily" className="btn btn-secondary" style={{ fontSize: '0.85rem' }}>
                    Play Daily
                  </Link>
                </div>
              ) : (
                <Link to="/puzzles/daily" className="btn btn-secondary" style={{ fontSize: '0.85rem' }}>
                  Open Daily
                </Link>
              )}
            </div>
          </section>

          <section className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Online Friends</h2>
              <Link to="/friends">All Friends</Link>
            </div>
            {onlineFriends.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                No friends online right now.
              </p>
            ) : (
              <div className="grid" style={{ gap: '0.45rem' }}>
                {onlineFriends.map((f) => (
                  <div
                    key={f.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '0.45rem 0.65rem',
                      background: 'var(--bg-surface-2)',
                      borderRadius: 'var(--radius)',
                    }}
                  >
                    <Link to={`/member/${f.username}`}>
                      <strong>@{f.username}</strong>
                    </Link>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <Link
                        to="/friends"
                        className="btn btn-primary"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                      >
                        Challenge
                      </Link>
                      <Link
                        to={`/friends?chat=${encodeURIComponent(f.username)}`}
                        className="btn btn-secondary"
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                      >
                        Message
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
