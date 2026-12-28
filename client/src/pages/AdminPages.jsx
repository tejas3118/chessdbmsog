import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function StaffOnly({ admin = false, children }) {
  const { user, loading } = useAuth();
  if (loading) return <p>Loading session…</p>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin' && (admin || user.role !== 'moderator')) return <p role="alert">Access denied.</p>;
  return children;
}

export function ReportsPage() {
  const [status, setStatus] = useState('queued');
  const [reports, setReports] = useState([]);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    apiFetch(`/api/admin/reports?status=${status}`).then(d => { if (active) setReports(d.reports); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [status, revision]);
  async function resolve(id, action) {
    if (action === 'ban' && !window.confirm('Ban this account and abort its active games?')) return;
    setBusy(true); setError('');
    try {
      await apiFetch(`/api/admin/reports/${id}/resolve`, { method: 'POST', body: JSON.stringify({ action }) });
      setRevision(n => n + 1);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <div className="grid">
    <h1>Report queue</h1>
    <label htmlFor="admin-reports-status">Status</label>{' '}
    <select id="admin-reports-status" name="status" value={status} onChange={e => { setError(''); setStatus(e.target.value); }}>
      {['queued','actioned','dismissed','reviewed','all'].map(s => <option key={s}>{s}</option>)}
    </select>
    {error && <p role="alert">{error}</p>}
    {!reports.length && <p>No reports in this queue.</p>}
    {reports.map(r => <article className="card" key={r.id}>
      <strong>#{r.id} · @{r.reported_username} · {r.reason}</strong>
      <p>Reported by @{r.reporter_username} · {r.created_at} · {r.status}</p>
      {r.game_id && <p>Game #{r.game_id}</p>}
      <p style={{ whiteSpace: 'pre-wrap' }}>{r.details}</p>
      {r.status === 'queued' && ['dismiss','warn','ban'].map(a =>
        <button key={a} className="btn btn-secondary" disabled={busy} onClick={() => resolve(r.id, a)}>{a}</button>)}
    </article>)}
  </div>;
}

const titles = {
  registrations: 'Registrations per day', gamesPerDay: 'Games per day by time class',
  averageLength: 'Average game length (moves)', topPlayers: 'Most active players',
  terminations: 'Termination reasons', ratings: 'Rating distribution (100-point buckets)',
  puzzlesByTheme: 'Puzzle success by theme', gameTypes: 'Bot and human games',
};

function DataChart({ title, rows }) {
  const keys = Object.keys(rows[0] || {});
  const numericKey = ['count','average_moves','games','success_percent'].find(k => keys.includes(k));
  const max = Math.max(1, ...rows.map(r => Number(r[numericKey]) || 0));
  return <section className="card">
    <h2>{title}</h2>
    {!rows.length ? <p>No data.</p> : <div className="grid" style={{ gap: 8 }}>
      {rows.map((row, i) => <div key={i}>
        <div>{keys.map(k => `${k.replaceAll('_',' ')}: ${typeof row[k] === 'number' && !Number.isInteger(row[k]) ? row[k].toFixed(1) : row[k]}`).join(' · ')}</div>
        <div style={{ height: 7, background: 'var(--bg-surface-2)', borderRadius: 4 }}>
          <div style={{ height: '100%', width: `${100 * (Number(row[numericKey]) || 0) / max}%`, background: 'var(--accent)', borderRadius: 4 }} />
        </div>
      </div>)}
    </div>}
  </section>;
}

export function StatsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { apiFetch('/api/admin/stats').then(setData).catch(e => setError(e.message)); }, []);
  const o = data?.outcomes;
  const pct = n => o?.total ? (100 * n / o.total).toFixed(1) : '0.0';
  return <div className="grid"><h1>Admin statistics</h1>
    {error && <p role="alert">{error}</p>}
    {data && <>
      <div className="card"><strong>Active users in 24 hours</strong> · {data.activeUsers}
        <p>White wins {pct(o.white_wins)}% · Black wins {pct(o.black_wins)}% · Draws {pct(o.draws)}%</p></div>
      {Object.entries(titles).map(([key, title]) => <DataChart key={key} title={title} rows={data[key]} />)}
    </>}
  </div>;
}

export function UsersPage() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    apiFetch(`/api/admin/users?q=${encodeURIComponent(query)}`).then(d => { if (active) setUsers(d.users); })
      .catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [query, revision]);
  async function change(id, role) {
    if (!window.confirm(`Change this user's role to ${role}?`)) return;
    setError('');
    try {
      await apiFetch(`/api/admin/users/${id}/role`, { method: 'POST', body: JSON.stringify({ role }) });
    } catch (e) { setError(e.message); } finally { setRevision(n => n + 1); }
  }
  return <div className="grid"><h1>Manage users</h1>
    <form onSubmit={e => { e.preventDefault(); setError(''); setQuery(q); }}>
      <label htmlFor="admin-users-search" style={{ position: 'absolute', left: '-9999px' }}>Search usernames</label>
      <input id="admin-users-search" name="q" aria-label="Search usernames" value={q} onChange={e => setQ(e.target.value)} />{' '}
      <button className="btn btn-primary">Search</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {users.map(u => <div className="card" key={u.id}>
      <strong>@{u.username}</strong> · {u.account_status}{' '}
      <label htmlFor={`admin-user-role-${u.id}`} style={{ position: 'absolute', left: '-9999px' }}>Role for {u.username}</label>
      <select id={`admin-user-role-${u.id}`} name={`role_${u.id}`} aria-label={`Role for ${u.username}`} value={u.role} onChange={e => change(u.id, e.target.value)}>
        {['user','moderator','admin'].map(r => <option key={r}>{r}</option>)}
      </select>
    </div>)}
  </div>;
}
