import { useState } from 'react';
import { apiFetch } from '../api/client.js';

export function ReportButton({ username, gameId }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('cheating');
  const [details, setDetails] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    try {
      await apiFetch('/api/reports', { method: 'POST', body: JSON.stringify({
        reported_username: username, reason, details, ...(gameId ? { game_id: gameId } : {}),
      }) });
      setOpen(false); setDetails(''); setMessage('Report submitted.');
    } catch (err) { setMessage(err.message); } finally { setBusy(false); }
  }
  return <>
    <button className="btn btn-secondary" onClick={() => { setMessage(''); setOpen(true); }}>Report {username}</button>
    {!open && message && <span role="status">{message}</span>}
    {open && <div role="dialog" aria-modal="true" aria-label="Report player" style={{ position: 'fixed', inset: 0, background: '#0009', zIndex: 50, display: 'grid', placeItems: 'center', padding: 16 }}>
      <form className="card grid" style={{ width: 'min(100%, 420px)', gap: 12 }} onSubmit={submit}>
        <h2>Report @{username}</h2>
        <label>Reason
          <select value={reason} onChange={e => setReason(e.target.value)}>
            {['cheating','abuse','spam','other'].map(r => <option key={r} value={r}>{r}</option>)}
          </select>
        </label>
        <label>Details<textarea required maxLength={2000} value={details} onChange={e => setDetails(e.target.value)} /></label>
        {message && <p role="alert">{message}</p>}
        <div><button className="btn btn-primary" disabled={busy}>Submit report</button>{' '}
          <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button></div>
      </form>
    </div>}
  </>;
}
