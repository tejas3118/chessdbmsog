import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function HomePage() {
  const { user, ratings } = useAuth();

  return (
    <div className="grid" style={{ gap: '1.5rem' }}>
      <section className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div>
            <h1 style={{ margin: '0 0 0.25rem' }}>
              Welcome back, {user.display_name}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              @{user.username} · Ad-free chess powered by SQLite
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="stat-label">Daily Streak</div>
            <div className="stat-value">{user.streak_days} days</div>
          </div>
        </div>
      </section>

      <section>
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>
          Your Ratings
        </h2>
        {ratings.length === 0 ? (
          <div className="card">No ratings found yet.</div>
        ) : (
          <div className="grid grid-4">
            {ratings.map((r) => (
              <div key={r.category} className="card">
                <div className="stat-label">{r.category}</div>
                <div className="stat-value">{r.rating}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="grid grid-2">
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Play Chess</h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            Queue for a live rated game, send a challenge link, or play on a local board.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/play" className="btn btn-primary">
              Play Online
            </Link>
            <Link to="/play/local" className="btn btn-secondary">
              Local 2P
            </Link>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Tactical Puzzles</h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            Sharpen your tactics with rated puzzles and the daily challenge.
          </p>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Link to="/puzzles" className="btn btn-primary">
              Rated Puzzles
            </Link>
            <Link to="/puzzles/daily" className="btn btn-secondary">
              Daily Puzzle
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
