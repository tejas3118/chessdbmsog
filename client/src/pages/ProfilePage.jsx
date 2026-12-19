import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function ProfilePage() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setNotFound(false);

    apiFetch(`/api/users/${encodeURIComponent(username)}`)
      .then((data) => {
        if (active) setProfile(data);
      })
      .catch((err) => {
        if (!active) return;
        if (err.status === 404) {
          setNotFound(true);
        } else {
          setError(err.message || 'Failed to load profile.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [username]);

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

  const { user, ratings, stats } = profile;
  const isOwner = currentUser?.username === user.username;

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
          <div>
            <h1 style={{ margin: '0 0 0.25rem' }}>
              {user.title ? `[${user.title}] ` : ''}
              {user.display_name}
            </h1>
            <p style={{ margin: '0 0 0.5rem', color: 'var(--text-secondary)' }}>
              @{user.username}
              {user.country_code ? ` · ${user.country_code}` : ''}
              {` · Views: ${user.profile_views}`}
            </p>
            <p style={{ margin: 0 }}>
              {user.bio || (
                <span style={{ color: 'var(--text-muted)' }}>No bio yet.</span>
              )}
            </p>
          </div>
          {isOwner && (
            <Link to="/settings" className="btn btn-secondary">
              Edit Profile
            </Link>
          )}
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

      <section className="card">
        <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.1rem' }}>
          Game Stats (W / D / L)
        </h2>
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
    </div>
  );
}
