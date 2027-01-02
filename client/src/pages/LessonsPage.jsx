import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client.js';

export function LessonsPage() {
  const [lessons, setLessons] = useState([]);
  const [levelFilter, setLevelFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/lessons')
      .then((d) => setLessons(d.lessons || []))
      .finally(() => setLoading(false));
  }, []);

  const levels = useMemo(
    () => ['all', ...Array.from(new Set(lessons.map((l) => l.level)))],
    [lessons]
  );
  const categories = useMemo(
    () => ['all', ...Array.from(new Set(lessons.map((l) => l.category)))],
    [lessons]
  );

  const filtered = useMemo(
    () =>
      lessons.filter(
        (l) =>
          (levelFilter === 'all' || l.level === levelFilter) &&
          (categoryFilter === 'all' || l.category === categoryFilter)
      ),
    [lessons, levelFilter, categoryFilter]
  );

  return (
    <div className="dash-stack">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Learn</h1>
        <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
          <select value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)} aria-label="Filter by level">
            {levels.map((lv) => (
              <option key={lv} value={lv}>
                {lv === 'all' ? 'All Levels' : lv}
              </option>
            ))}
          </select>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Filter by category">
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'all' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Link
        to="/learn/openings"
        className="card"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '1rem',
          flexWrap: 'wrap',
          borderColor: 'var(--accent)',
          textDecoration: 'none',
        }}
      >
        <div style={{ display: 'grid', gap: '0.25rem' }}>
          <strong style={{ fontSize: '1.15rem', color: 'var(--text-primary)' }}>
            Openings
          </strong>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Explore popular openings (Italian Game, Ruy Lopez, Sicilian, French, Caro-Kann, Queen&apos;s Gambit, London System, King&apos;s Indian), practice lines interactively, and play from any position with Coach.
          </p>
        </div>
        <span className="btn btn-primary">Explore Openings</span>
      </Link>

      {loading ? (
        <div className="card">Loading lessons...</div>
      ) : filtered.length === 0 ? (
        <div className="card">No lessons match these filters.</div>
      ) : (
        <div className="grid grid-3">
          {filtered.map((l) => (
            <Link key={l.id} to={`/learn/${l.id}`} className="card" style={{ display: 'grid', gap: '0.45rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <strong style={{ fontSize: '1.05rem' }}>{l.title}</strong>
                {l.completed && (
                  <span style={{ color: 'var(--accent)', fontWeight: 800, fontSize: '1.1rem' }} title="Completed">
                    ✓
                  </span>
                )}
              </div>
              <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{l.description}</p>
              <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <span>{l.level}</span>
                <span>·</span>
                <span>{l.category}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
