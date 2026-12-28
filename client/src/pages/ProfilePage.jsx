import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { ReportButton } from '../components/ReportButton.jsx';

function RatingLineChart({ history }) {
  if (!history || history.length === 0) {
    return (
      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
        No rating history recorded in this category yet.
      </p>
    );
  }

  const points = [history[0].rating_before, ...history.map((h) => h.rating_after)];
  const minVal = Math.min(...points) - 20;
  const maxVal = Math.max(...points) + 20;
  const span = Math.max(1, maxVal - minVal);

  const w = 520;
  const h = 140;
  const pad = 16;

  const coords = points.map((val, idx) => {
    const x =
      points.length === 1
        ? w / 2
        : pad + (idx / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((val - minVal) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      style={{ width: '100%', maxWidth: w, height: 'auto', display: 'block' }}
      role="img"
      aria-label="Rating progression chart"
    >
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth="2.5"
        points={coords.join(' ')}
      />
      <text x={pad} y={14} fill="var(--text-muted)" fontSize="11">
        High: {Math.max(...points)}
      </text>
      <text x={pad} y={h - 3} fill="var(--text-muted)" fontSize="11">
        Low: {Math.min(...points)} · Latest: {points[points.length - 1]}
      </text>
    </svg>
  );
}

export function ProfilePage() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [detailedStats, setDetailedStats] = useState(null);
  const [recentGames, setRecentGames] = useState([]);
  const [chartCategory, setChartCategory] = useState('rapid');
  const [ratingHistory, setRatingHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [friendNotice, setFriendNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setNotFound(false);

    Promise.all([
      apiFetch(`/api/users/${encodeURIComponent(username)}`),
      apiFetch(`/api/users/${encodeURIComponent(username)}/stats`),
      apiFetch(`/api/games/archive?username=${encodeURIComponent(username)}&limit=5`),
    ])
      .then(([profData, statsData, archData]) => {
        if (!active) return;
        setProfile(profData);
        setDetailedStats(statsData);
        setRecentGames(archData.items || []);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 404) setNotFound(true);
        else setError(err.message || 'Failed to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [username]);

  useEffect(() => {
    let active = true;
    apiFetch(
      `/api/users/${encodeURIComponent(username)}/rating-history?category=${chartCategory}`
    )
      .then((data) => {
        if (active) setRatingHistory(data.history || []);
      })
      .catch(() => {
        if (active) setRatingHistory([]);
      });
    return () => {
      active = false;
    };
  }, [username, chartCategory]);

  const totals = useMemo(() => {
    const list = detailedStats?.byTimeClass || [];
    return list.reduce(
      (acc, s) => ({
        wins: acc.wins + s.wins,
        draws: acc.draws + s.draws,
        losses: acc.losses + s.losses,
        total: acc.total + s.total,
      }),
      { wins: 0, draws: 0, losses: 0, total: 0 }
    );
  }, [detailedStats]);

  if (loading) {
    return (
      <div className="card" role="status">
        Loading profile...
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Player Not Found</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          No active player matches @{username}.
        </p>
        <Link to="/home" className="btn btn-secondary">
          Back to Home
        </Link>
      </div>
    );
  }

  if (error) {
    return (
      <div className="alert alert-error" role="alert">
        {error}
      </div>
    );
  }

  const { user, ratings, stats, clubs = [] } = profile;
  const isOwner = currentUser?.username === user.username;
  const isOnline = user.last_online_at
    ? Date.now() - new Date(user.last_online_at).getTime() < 5 * 60 * 1000
    : false;

  const handleAddFriend = async () => {
    setFriendNotice('');
    try {
      await apiFetch('/api/friends/requests', {
        method: 'POST',
        body: JSON.stringify({ username: user.username }),
      });
      setFriendNotice('Friend request sent!');
    } catch (err) {
      setFriendNotice(err.message || 'Could not send friend request.');
    }
  };
  const winPct = totals.total ? (totals.wins / totals.total) * 100 : 0;
  const drawPct = totals.total ? (totals.draws / totals.total) * 100 : 0;
  const lossPct = totals.total ? (totals.losses / totals.total) * 100 : 0;

  return (
    <div className="grid" style={{ gap: '1.5rem' }}>
      <section className="card">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: '1rem',
          }}
        >
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
            <Avatar url={user.avatar_url} name={user.display_name || user.username} size={64} />
            <div>
              <h1 style={{ margin: '0 0 0.25rem' }}>
                {user.title ? `[${user.title}] ` : ''}
                {user.display_name}
              </h1>
              <p style={{ margin: '0 0 0.5rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <span>@{user.username}</span>
                {user.country_code ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                    <span className={`fi fi-${user.country_code.toLowerCase()}`} />
                    {user.country_code}
                  </span>
                ) : null}
                <span>·</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color: isOnline ? '#4ade80' : 'var(--text-muted)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: isOnline ? '#4ade80' : '#6b7280', display: 'inline-block' }} />
                  {isOnline ? 'Online' : 'Offline'}
                </span>
                {user.created_at ? <span>· Joined {new Date(user.created_at).toLocaleDateString()}</span> : null}
                <span>· Views: {user.profile_views}</span>
              </p>
              <p style={{ margin: 0 }}>
                {user.bio || (
                  <span style={{ color: 'var(--text-muted)' }}>No bio yet.</span>
                )}
              </p>
              {!isOwner && currentUser ? (
                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary" onClick={handleAddFriend}>
                    Add Friend
                  </button>
                  <Link to={`/friends?chat=${encodeURIComponent(user.username)}`} className="btn btn-secondary">
                    Message
                  </Link>
                  <Link to={`/play?challenge=${encodeURIComponent(user.username)}`} className="btn btn-secondary">
                    Challenge
                  </Link>
                </div>
              ) : null}
              {friendNotice ? (
                <p style={{ margin: '0.4rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {friendNotice}
                </p>
              ) : null}
            </div>
          </div>
          {isOwner && (
            <Link to="/settings" className="btn btn-secondary">
              Edit Profile
            </Link>
          )}
          {currentUser && !isOwner && <ReportButton username={user.username} />}
        </div>
      </section>

      <section>
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>Ratings</h2>
        <div className="grid grid-4">
          {ratings.map((r) => (
            <div key={r.category} className="card">
              <div className="stat-label">{r.category}</div>
              <div className="stat-value">{r.rating}</div>
            </div>
          ))}
        </div>
      </section>

      {detailedStats && (
        <section className="grid grid-4">
          <div className="card">
            <div className="stat-label">Current Win Streak</div>
            <div className="stat-value">{detailedStats.currentWinStreak}</div>
          </div>
          <div className="card">
            <div className="stat-label">Longest Win Streak</div>
            <div className="stat-value">{detailedStats.longestWinStreak}</div>
          </div>
          <div className="card">
            <div className="stat-label">Avg Game Length</div>
            <div className="stat-value">{detailedStats.avgPlies} plies</div>
          </div>
          <div className="card">
            <div className="stat-label">Top Opening (3 plies)</div>
            <div style={{ fontWeight: 700, marginTop: '0.35rem' }}>
              {detailedStats.topThreePlies
                ? `${detailedStats.topThreePlies.pattern} (${detailedStats.topThreePlies.count})`
                : '—'}
            </div>
          </div>
        </section>
      )}

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Rating History</h2>
          <div style={{ display: 'flex', gap: '0.35rem' }}>
            {['bullet', 'blitz', 'rapid'].map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn ${chartCategory === cat ? 'btn-primary' : 'btn-secondary'}`}
                style={{ padding: '0.3rem 0.65rem', textTransform: 'capitalize' }}
                onClick={() => setChartCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        <RatingLineChart history={ratingHistory} />
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>
          Game Stats (W / D / L)
        </h2>
        {totals.total > 0 && (
          <div
            aria-label={`Wins ${totals.wins}, Draws ${totals.draws}, Losses ${totals.losses}`}
            style={{
              display: 'flex',
              height: 12,
              borderRadius: 999,
              overflow: 'hidden',
              marginBottom: '1rem',
              background: 'var(--bg-surface-2)',
            }}
          >
            <div style={{ width: `${winPct}%`, background: 'var(--accent)' }} />
            <div style={{ width: `${drawPct}%`, background: 'var(--text-muted)' }} />
            <div style={{ width: `${lossPct}%`, background: 'var(--danger)' }} />
          </div>
        )}
        {stats.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No completed games yet.
          </p>
        ) : (
          <div className="grid grid-4">
            {stats.map((s) => (
              <div
                key={s.time_class}
                style={{
                  padding: '0.75rem',
                  background: 'var(--bg-surface-2)',
                  borderRadius: 'var(--radius)',
                }}
              >
                <div className="stat-label">{s.time_class}</div>
                <div style={{ fontWeight: 700, marginTop: '0.25rem' }}>
                  {s.wins}W / {s.draws}D / {s.losses}L ({s.total} total)
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>
          {isOwner ? 'My Clubs' : `${user.username}'s Clubs`}
        </h2>
        {clubs.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            Not a member of any clubs yet.
          </p>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {clubs.map((c) => (
              <Link
                key={c.id}
                to={`/club/${c.slug}`}
                className="btn btn-secondary"
              >
                {c.name} ({c.role}) · {c.member_count}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Recent Games</h2>
          <Link to={`/games/archive?username=${encodeURIComponent(user.username)}`}>
            View Full Archive
          </Link>
        </div>
        {recentGames.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>No recent games.</p>
        ) : (
          <div className="grid" style={{ gap: '0.5rem' }}>
            {recentGames.map((g) => (
              <div
                key={g.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.55rem 0.75rem',
                  background: 'var(--bg-surface-2)',
                  borderRadius: 'var(--radius)',
                }}
              >
                <span>
                  <strong style={{ textTransform: 'uppercase', marginRight: '0.5rem' }}>
                    {g.user_result}
                  </strong>
                  vs {g.opponent_name} · {g.time_control_label}
                </span>
                <Link to={`/game/${g.id}/replay`} className="btn btn-secondary">
                  Replay
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
