import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { GameHistoryTable } from '../components/chess/GameHistoryTable.jsx';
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

      <div className="card game-history-panel">
        <h2 className="game-history-heading">Game History</h2>
        {items.length === 0 && !loading ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No finished games match these filters.
          </p>
        ) : (
          <GameHistoryTable games={items} />
        )}

        {nextCursor && (
          <div className="archive-load-more" style={{ marginTop: '1rem', textAlign: 'center' }}>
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
