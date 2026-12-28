import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const CATEGORIES = ['rapid', 'blitz', 'bullet', 'puzzle'];

export function LeaderboardPage() {
  const { user } = useAuth();
  const [category, setCategory] = useState('rapid');
  const [scope, setScope] = useState('global');
  const [country, setCountry] = useState(user?.country_code || 'US');
  const [searchQ, setSearchQ] = useState('');
  const [rows, setRows] = useState([]);
  const [myRank, setMyRank] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ category, scope, limit: '50' });
    if (scope === 'country' && country.trim()) {
      params.set('country', country.trim().toUpperCase());
    }
    if (searchQ.trim()) {
      params.set('q', searchQ.trim());
    }

    apiFetch(`/api/leaderboard?${params.toString()}`)
      .then((data) => {
        if (!active) return;
        setRows(data.rows || []);
        setMyRank(data.myRank || null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Failed to load leaderboard.');
        setRows([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [category, scope, country, searchQ]);

  const inTopRows = myRank && rows.some((r) => r.user_id === myRank.user_id);

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <h1 style={{ margin: 0 }}>Leaderboard</h1>

      <div className="tabs" role="tablist" aria-label="Rating categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={category === cat}
            className={`tab-btn ${category === cat ? 'active' : ''}`}
            onClick={() => setCategory(cat)}
            style={{ textTransform: 'capitalize' }}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          {['global', 'country', 'friends'].map((sc) => (
            <button
              key={sc}
              type="button"
              className={`btn ${scope === sc ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setScope(sc)}
              disabled={sc === 'friends' && !user}
              style={{ textTransform: 'capitalize' }}
            >
              {sc}
            </button>
          ))}
        </div>

        {scope === 'country' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <label htmlFor="lb-country" style={{ margin: 0 }}>Country:</label>
            <input
              id="lb-country"
              maxLength={2}
              style={{ width: 70 }}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </div>
        )}

        <input
          className="input"
          type="search"
          placeholder="Search player..."
          value={searchQ}
          onChange={(e) => setSearchQ(e.target.value)}
          aria-label="Search player"
          style={{ minWidth: 200, marginLeft: 'auto' }}
        />
      </div>

      {myRank && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <Avatar url={myRank.avatar_url} name={myRank.display_name || myRank.username} size={28} />
          <span>
            Your Rank: <strong>#{myRank.rank}</strong> · {myRank.username} ·{' '}
            <strong>{myRank.rating}</strong> ({myRank.wins}W / {myRank.draws}D / {myRank.losses}L)
          </span>
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="card" style={{ overflowX: 'auto' }}>
        {loading ? (
          <p style={{ margin: 0 }}>Loading leaderboard...</p>
        ) : rows.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No players found for this filter.
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)', color: 'var(--text-muted)' }}>
                <th style={{ padding: '0.5rem' }}>Rank</th>
                <th style={{ padding: '0.5rem' }}>Player</th>
                <th style={{ padding: '0.5rem' }}>Country</th>
                <th style={{ padding: '0.5rem' }}>Rating</th>
                <th style={{ padding: '0.5rem' }}>W / D / L</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isMe = user && r.user_id === user.id;
                return (
                  <tr
                    key={r.user_id}
                    style={{
                      borderBottom: '1px solid var(--border)',
                      background: isMe ? 'var(--success-bg)' : 'transparent',
                    }}
                  >
                    <td style={{ padding: '0.55rem 0.5rem', fontWeight: 700 }}>#{r.rank}</td>
                    <td style={{ padding: '0.55rem 0.5rem' }}>
                      <Link
                        to={`/member/${r.username}`}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                      >
                        <Avatar url={r.avatar_url} name={r.display_name || r.username} size={28} />
                        <span>
                          {r.title ? `[${r.title}] ` : ''}
                          {r.username}
                        </span>
                      </Link>
                    </td>
                    <td style={{ padding: '0.55rem 0.5rem', color: 'var(--text-secondary)' }}>
                      {r.country_code ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span className={`fi fi-${r.country_code.toLowerCase()}`} />
                          {r.country_code}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td style={{ padding: '0.55rem 0.5rem', fontWeight: 700 }}>{r.rating}</td>
                    <td style={{ padding: '0.55rem 0.5rem', color: 'var(--text-secondary)' }}>
                      {r.wins} / {r.draws} / {r.losses}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
