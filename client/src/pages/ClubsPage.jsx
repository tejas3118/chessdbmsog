import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export function ClubsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [q, setQ] = useState('');
  const [sort, setSort] = useState('members');
  const [clubs, setClubs] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create club modal
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const loadClubs = useCallback(
    async (cursor = null, append = false) => {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams({ sort, limit: '20' });
        if (q.trim()) params.set('q', q.trim());
        if (cursor) params.set('cursor', cursor);

        const data = await apiFetch(`/api/clubs?${params.toString()}`);
        setClubs((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
        setNextCursor(data.nextCursor || null);
      } catch (err) {
        setError(err.message || 'Failed to load clubs.');
      } finally {
        setLoading(false);
      }
    },
    [q, sort]
  );

  useEffect(() => {
    loadClubs(null, false);
  }, [loadClubs]);

  const handleSearch = (e) => {
    e.preventDefault();
    loadClubs(null, false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreateError('');
    setCreating(true);
    try {
      const data = await apiFetch('/api/clubs', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          country_code: countryCode.trim() ? countryCode.trim().toUpperCase() : null,
        }),
      });
      setShowCreate(false);
      navigate(`/club/${data.club.slug}`);
    } catch (err) {
      setCreateError(err.message || 'Could not create club.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Clubs</h1>
        {user && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCreateError('');
              setShowCreate(true);
            }}
          >
            Create Club
          </button>
        )}
      </div>

      <form
        className="card"
        onSubmit={handleSearch}
        style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}
      >
        <label htmlFor="clubs-search" style={{ position: 'absolute', left: '-9999px' }}>Search clubs</label>
        <input
          id="clubs-search"
          name="q"
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search clubs..."
          aria-label="Search clubs"
          style={{ flex: 1, minWidth: 200 }}
        />
        <label htmlFor="clubs-sort" style={{ position: 'absolute', left: '-9999px' }}>Sort clubs</label>
        <select
          id="clubs-sort"
          name="sort"
          aria-label="Sort clubs"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
        >
          <option value="members">Most Members</option>
          <option value="new">Newest</option>
        </select>
        <button type="submit" className="btn btn-secondary">
          Search
        </button>
      </form>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="grid grid-2">
        {loading && clubs.length === 0 ? (
          <div className="card">Loading clubs...</div>
        ) : clubs.length === 0 ? (
          <div className="card">No clubs found.</div>
        ) : (
          clubs.map((c) => (
            <Link
              key={c.id}
              to={`/club/${c.slug}`}
              className="card"
              style={{
                display: 'block',
                color: 'var(--text-primary)',
                textDecoration: 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                  <Avatar url={c.emblem_url} name={c.name} size={40} shape="square" />
                  <h2 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--accent)' }}>
                    {c.name}
                  </h2>
                </div>
                <span className="badge-soon">{c.member_count} members</span>
              </div>
              <p style={{ margin: '0.5rem 0', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {c.description}
              </p>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Owner: @{c.owner_username}
                {c.country_code ? ` · ${c.country_code}` : ''}
              </div>
            </Link>
          ))
        )}
      </div>

      {nextCursor && (
        <div style={{ textAlign: 'center' }}>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading}
            onClick={() => loadClubs(nextCursor, true)}
          >
            {loading ? 'Loading...' : 'Load More'}
          </button>
        </div>
      )}

      {showCreate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Club"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 50,
          }}
        >
          <form className="card" style={{ maxWidth: 440, width: '100%' }} onSubmit={handleCreate}>
            <h2 style={{ marginTop: 0 }}>Create Club</h2>
            {createError && <div className="alert alert-error">{createError}</div>}

            <div className="form-group">
              <label htmlFor="club-name">Club Name</label>
              <input
                id="club-name"
                name="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                minLength={3}
                maxLength={60}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="club-desc">Description</label>
              <textarea
                id="club-desc"
                name="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="club-country">Country Code (optional, 2 letters)</label>
              <input
                id="club-country"
                name="country_code"
                maxLength={2}
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                placeholder="US"
              />
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? 'Creating...' : 'Create'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
