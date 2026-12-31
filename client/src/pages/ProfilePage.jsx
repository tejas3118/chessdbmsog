import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import { GameHistoryTable } from '../components/chess/GameHistoryTable.jsx';
import { ReportButton } from '../components/ReportButton.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const TABS = ['Overview', 'Games', 'Stats', 'Posts', 'Friends', 'Awards', 'Clubs'];

function MiniLineChart({ history }) {
  if (!history || history.length === 0) {
    return <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>No history</span>;
  }
  const points = [history[0].rating_before, ...history.map((h) => h.rating_after)];
  const minVal = Math.min(...points) - 10;
  const maxVal = Math.max(...points) + 10;
  const span = Math.max(1, maxVal - minVal);
  const w = 140;
  const h = 42;
  const pad = 4;
  const coords = points.map((val, idx) => {
    const x = points.length === 1 ? w / 2 : pad + (idx / (points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((val - minVal) / span) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', height: 42, display: 'block' }} aria-hidden="true">
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={coords.join(' ')} />
    </svg>
  );
}

function CategoryIcon({ category }) {
  const props = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', strokeWidth: 2, 'aria-hidden': 'true' };
  if (category === 'bullet') {
    return <svg {...props} stroke="#e6b800"><path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" /></svg>;
  }
  if (category === 'blitz') {
    return <svg {...props} stroke="#f0c419"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>;
  }
  if (category === 'puzzle') {
    return <svg {...props} stroke="#f59e0b"><rect x="4" y="4" width="16" height="16" rx="3" /></svg>;
  }
  return (
    <svg {...props} stroke="#81b64c">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 15" />
    </svg>
  );
}

export function ProfilePage() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('Overview');
  const [profile, setProfile] = useState(null);
  const [detailedStats, setDetailedStats] = useState(null);
  const [recentGames, setRecentGames] = useState([]);
  const [friends, setFriends] = useState([]);
  const [historyByCat, setHistoryByCat] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [friendNotice, setFriendNotice] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setNotFound(false);

    Promise.allSettled([
      apiFetch(`/api/users/${encodeURIComponent(username)}`),
      apiFetch(`/api/users/${encodeURIComponent(username)}/stats`),
      apiFetch(`/api/games/archive?username=${encodeURIComponent(username)}&limit=5`),
      apiFetch(`/api/users/${encodeURIComponent(username)}/rating-history?category=rapid`),
      apiFetch(`/api/users/${encodeURIComponent(username)}/rating-history?category=blitz`),
      apiFetch(`/api/users/${encodeURIComponent(username)}/rating-history?category=bullet`),
      apiFetch('/api/friends'),
    ])
      .then(([profRes, statsRes, archRes, rapidRes, blitzRes, bulletRes, friendsRes]) => {
        if (!active) return;
        if (profRes.status === 'rejected') {
          if (profRes.reason?.status === 404) setNotFound(true);
          else setError(profRes.reason?.message || 'Failed to load profile.');
          return;
        }
        setProfile(profRes.value);
        if (statsRes.status === 'fulfilled') setDetailedStats(statsRes.value);
        if (archRes.status === 'fulfilled') setRecentGames(archRes.value?.items || []);
        setHistoryByCat({
          rapid: rapidRes.status === 'fulfilled' ? rapidRes.value?.history || [] : [],
          blitz: blitzRes.status === 'fulfilled' ? blitzRes.value?.history || [] : [],
          bullet: bulletRes.status === 'fulfilled' ? bulletRes.value?.history || [] : [],
        });
        if (friendsRes.status === 'fulfilled') setFriends(friendsRes.value?.friends || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [username]);

  const ratingByCat = useMemo(() => {
    const map = {};
    for (const r of profile?.ratings || []) {
      map[r.category] = r.rating;
    }
    return map;
  }, [profile?.ratings]);

  const deltaByCat = useMemo(() => {
    const out = {};
    for (const cat of ['rapid', 'blitz', 'bullet']) {
      const h = historyByCat[cat] || [];
      if (h.length > 0) {
        const last = h[h.length - 1];
        out[cat] = last.rating_after - last.rating_before;
      } else {
        out[cat] = null;
      }
    }
    return out;
  }, [historyByCat]);

  if (loading) {
    return <div className="card" role="status">Loading profile...</div>;
  }

  if (notFound) {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Player Not Found</h1>
        <p style={{ color: 'var(--text-secondary)' }}>No active player matches @{username}.</p>
        <Link to="/home" className="btn btn-secondary">Back to Home</Link>
      </div>
    );
  }

  if (error || !profile) {
    return <div className="alert alert-error" role="alert">{error || 'Failed to load profile.'}</div>;
  }

  const { user, clubs = [] } = profile;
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

  return (
    <div className="dash-stack">
      {/* 1. Header Card + Tabs */}
      <section className="card" style={{ paddingBottom: 0 }}>
        <div className="profile-header">
          <div className="profile-header-left">
            <Avatar url={user.avatar_url} name={user.display_name || user.username} size={88} shape="square" />
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '1.45rem' }}>{user.username}</h1>
                {user.country_code && (
                  <span className={`fi fi-${user.country_code.toLowerCase()}`} title={user.country_code.toUpperCase()} />
                )}
                <span style={{ fontSize: '0.82rem', color: isOnline ? '#4ade80' : 'var(--text-muted)' }}>
                  ● {isOnline ? 'Online' : 'Offline'}
                </span>
              </div>
              <div style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginTop: '0.15rem' }}>
                {user.display_name}
              </div>
              {user.bio && (
                <p style={{ margin: '0.35rem 0', fontSize: '0.9rem' }}>
                  {user.bio}
                </p>
              )}
              <div style={{ display: 'flex', gap: '0.9rem', flexWrap: 'wrap', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                {user.location && <span>📍 {user.location}</span>}
                {user.created_at && <span>Joined {new Date(user.created_at).toLocaleDateString()}</span>}
                <span>Friends: {isOwner ? friends.length : '—'}</span>
                <span>Views: {user.profile_views ?? 0}</span>
              </div>
              {user.about_me && (
                <div
                  style={{ marginTop: '0.5rem', fontSize: '0.9rem', color: 'var(--text-secondary)' }}
                  dangerouslySetInnerHTML={{ __html: user.about_me }}
                />
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {isOwner ? (
              <Link to="/settings" className="btn btn-secondary">Edit Profile</Link>
            ) : currentUser ? (
              <>
                <button type="button" className="btn btn-primary" onClick={handleAddFriend}>Add Friend</button>
                <Link to={`/friends?chat=${encodeURIComponent(user.username)}`} className="btn btn-secondary">Message</Link>
                <Link to={`/play/online?challenge=${encodeURIComponent(user.username)}`} className="btn btn-secondary">Challenge</Link>
                <ReportButton username={user.username} />
              </>
            ) : null}
          </div>
        </div>

        {friendNotice && (
          <p style={{ margin: '0.5rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{friendNotice}</p>
        )}

        <div className="profile-tabs" role="tablist" aria-label="Profile sections">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={activeTab === tab}
              className={`profile-tab ${activeTab === tab ? 'active' : ''}`}
              onClick={() => setActiveTab(tab)}
            >
              {tab}
            </button>
          ))}
        </div>
      </section>

      {/* 2. Overview Tab */}
      {activeTab === 'Overview' && (
        <div className="profile-overview-grid">
          <div className="dash-stack">
            <div className="profile-rating-cards">
              {['rapid', 'blitz', 'bullet'].map((cat) => {
                const delta = deltaByCat[cat];
                return (
                  <div key={cat} className="card" style={{ display: 'grid', gap: '0.4rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', textTransform: 'capitalize', fontWeight: 700 }}>
                        <CategoryIcon category={cat} />
                        {cat}
                      </span>
                      {delta !== null && delta !== 0 && (
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: delta > 0 ? 'var(--accent)' : 'var(--danger)' }}>
                          {delta > 0 ? `+${delta}` : delta}
                        </span>
                      )}
                    </div>
                    <div className="stat-value" style={{ fontSize: '1.45rem' }}>{ratingByCat[cat] ?? 1200}</div>
                    <MiniLineChart history={historyByCat[cat]} />
                  </div>
                );
              })}
            </div>

            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Game History</h2>
                <Link to={`/games/archive?username=${encodeURIComponent(user.username)}`}>See More</Link>
              </div>
              {recentGames.length === 0 ? (
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>No completed games yet.</p>
              ) : (
                <GameHistoryTable games={recentGames} />
              )}
            </section>
          </div>

          <aside className="dash-stack">
            <section className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
                <h2 style={{ margin: 0, fontSize: '1rem' }}>Friends</h2>
                <button type="button" className="btn btn-secondary" style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }} onClick={() => setActiveTab('Friends')}>
                  View All
                </button>
              </div>
              {isOwner && friends.length > 0 ? (
                <div className="profile-friends-grid">
                  {friends.slice(0, 8).map((f) => (
                    <Link key={f.id} to={`/member/${f.username}`} title={`@${f.username}`}>
                      <Avatar url={f.avatar_url} name={f.username} size={42} shape="square" />
                    </Link>
                  ))}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                  {isOwner ? 'No friends yet.' : 'Friends list is private.'}
                </p>
              )}
            </section>

            <section className="card">
              <h2 style={{ margin: '0 0 0.4rem', fontSize: '1rem' }}>Awards</h2>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-muted)' }}>Coming soon</p>
            </section>
          </aside>
        </div>
      )}

      {/* 3. Games Tab */}
      {activeTab === 'Games' && (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Recent Games</h2>
            <Link to={`/games/archive?username=${encodeURIComponent(user.username)}`}>Full Archive</Link>
          </div>
          {recentGames.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>No completed games yet.</p>
          ) : (
            <GameHistoryTable games={recentGames} />
          )}
        </section>
      )}

      {/* 3. Stats Tab */}
      {activeTab === 'Stats' && (
        <div className="dash-stack">
          <section className="card">
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>Ratings</h2>
            <table className="gh-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Rating</th>
                  <th>Change</th>
                </tr>
              </thead>
              <tbody>
                {['rapid', 'blitz', 'bullet', 'puzzle'].map((cat) => {
                  const delta = deltaByCat[cat];
                  return (
                    <tr key={cat}>
                      <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{cat}</td>
                      <td>{ratingByCat[cat] ?? 1200}</td>
                      <td style={{ color: delta > 0 ? 'var(--accent)' : delta < 0 ? 'var(--danger)' : 'var(--text-muted)' }}>
                        {delta == null || delta === 0 ? '—' : delta > 0 ? `+${delta}` : delta}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {detailedStats && (
            <section className="grid grid-4">
              <div className="card">
                <div className="stat-label">Current Streak</div>
                <div className="stat-value">{detailedStats.currentWinStreak}</div>
              </div>
              <div className="card">
                <div className="stat-label">Longest Streak</div>
                <div className="stat-value">{detailedStats.longestWinStreak}</div>
              </div>
              <div className="card">
                <div className="stat-label">Avg Game Length</div>
                <div className="stat-value">{detailedStats.avgPlies} plies</div>
              </div>
              <div className="card">
                <div className="stat-label">Top Opening</div>
                <div style={{ fontWeight: 700, marginTop: '0.35rem' }}>
                  {detailedStats.topThreePlies ? `${detailedStats.topThreePlies.pattern} (${detailedStats.topThreePlies.count})` : '—'}
                </div>
              </div>
            </section>
          )}
        </div>
      )}

      {/* 4. Friends Tab */}
      {activeTab === 'Friends' && (
        <section className="card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>Friends</h2>
          {isOwner && friends.length > 0 ? (
            <div className="grid grid-4">
              {friends.map((f) => (
                <Link key={f.id} to={`/member/${f.username}`} className="card" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.65rem' }}>
                  <Avatar url={f.avatar_url} name={f.username} size={36} shape="square" />
                  <span style={{ fontWeight: 600 }}>@{f.username}</span>
                </Link>
              ))}
            </div>
          ) : (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              {isOwner ? 'No friends yet.' : 'Friends list is private.'}
            </p>
          )}
        </section>
      )}

      {/* 4. Clubs Tab */}
      {activeTab === 'Clubs' && (
        <section className="card">
          <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>Clubs</h2>
          {clubs.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Not a member of any clubs yet.</p>
          ) : (
            <div className="grid grid-3">
              {clubs.map((c) => (
                <Link key={c.id} to={`/club/${c.slug}`} className="card" style={{ padding: '0.85rem' }}>
                  <div style={{ fontWeight: 700 }}>{c.name}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{c.role}</div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 4. Posts & Awards Tabs */}
      {(activeTab === 'Posts' || activeTab === 'Awards') && (
        <section className="card">
          <h2 style={{ margin: '0 0 0.4rem', fontSize: '1.1rem' }}>{activeTab}</h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>Coming soon</p>
        </section>
      )}
    </div>
  );
}
