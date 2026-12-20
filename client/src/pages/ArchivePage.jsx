import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function ArchivePage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialUser = searchParams.get('username') || user?.username || '';

  const [username, setUsername] = useState(initialUser);
  const [timeClass, setTimeClass] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [opponent, setOpponent] = useState('');

  const [items, setItems] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!username && user?.username) {
      setUsername(user.username);
    }
  }, [user, username]);

  const fetchArchive = useCallback(
    async (cursor = null, append = false) => {
      if (!username.trim()) return;
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({
          username: username.trim(),
          limit: '15',
        });
        if (timeClass) params.set('time_class', timeClass);
        if (resultFilter) params.set('result', resultFilter);
        if (opponent.trim()) params.set('opponent', opponent.trim());
        if (cursor) params.set('cursor', cursor);

        const data = await apiFetch(`/api/games/archive?${params.toString()}`);
        setItems((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
        setNextCursor(data.nextCursor || null);
      } catch (err) {
        setError(err.message || 'Failed to load archive.');
      } finally {
        setLoading(false);
      }
    },
    [username, timeClass, resultFilter, opponent]
  );

  useEffect(() => {
    if (username.trim()) {
      fetchArchive(null, false);
    }
  }, [fetchArchive, username]);

  const handleFilterSubmit = (e) => {
    e.preventDefault();
    fetchArchive(null, false);
  };

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>Game Archive</h1>

      <form
        className="card"
        onSubmit={handleFilterSubmit}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '0.75rem',
          alignItems: 'end',
        }}
      >
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="arch-user">Player Username</label>
          <input
            id="arch-user"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="alice"
            required
          />
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="arch-tc">Time Class</label>
          <select
            id="arch-tc"
            value={timeClass}
            onChange={(e) => setTimeClass(e.target.value)}
          >
            <option value="">All</option>
            <option value="bullet">Bullet</option>
            <option value="blitz">Blitz</option>
            <option value="rapid">Rapid</option>
          </select>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="arch-res">Result</label>
          <select
            id="arch-res"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
          >
            <option value="">All</option>
            <option value="win">Win</option>
            <option value="loss">Loss</option>
            <option value="draw">Draw</option>
          </select>
        </div>

        <div className="form-group" style={{ marginBottom: 0 }}>
          <label htmlFor="arch-opp">Opponent</label>
          <input
            id="arch-opp"
            value={opponent}
            onChange={(e) => setOpponent(e.target.value)}
            placeholder="Username or Bot"
          />
        </div>

        <button type="submit" className="btn btn-primary" disabled={loading}>
          Filter
        </button>
      </form>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="card">
        {items.length === 0 && !loading ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No finished games match these filters.
          </p>
        ) : (
          <div className="grid" style={{ gap: '0.5rem' }}>
            {items.map((g) => (
              <div
                key={g.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.65rem 0.85rem',
                  background: 'var(--bg-surface-2)',
                  borderRadius: 'var(--radius)',
                  gap: '0.75rem',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <span
                    style={{
                      display: 'inline-block',
                      minWidth: 46,
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      color:
                        g.user_result === 'win'
                          ? 'var(--accent)'
                          : g.user_result === 'loss'
                          ? 'var(--danger)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {g.user_result}
                  </span>
                  <strong>
                    vs {g.opponent_name}
                    {g.opponent_type === 'bot' ? ` (Bot ${g.opponent_bot_elo})` : ''}
                  </strong>{' '}
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    · {g.time_control_label} ({g.time_class}) · {g.user_color} ·{' '}
                    {g.ply_count} plies · {g.termination}
                  </span>
                </div>
                <Link to={`/game/${g.id}/replay`} className="btn btn-secondary">
                  Replay
                </Link>
                <Link to={`/game/${g.id}/review`} className="btn btn-primary">Review</Link>
              </div>
            ))}
          </div>
        )}

        {nextCursor && (
          <div style={{ marginTop: '1rem', textAlign: 'center' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={loading}
              onClick={() => fetchArchive(nextCursor, true)}
            >
              {loading ? 'Loading...' : 'Load More'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
