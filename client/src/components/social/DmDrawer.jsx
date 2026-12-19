import { useCallback, useEffect, useMemo, useState } from 'react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useGameSocket } from '../../hooks/useGameSocket.js';

export function DmDrawer({ peerUsername, onClose }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const loadMessages = useCallback(async () => {
    if (!peerUsername) return;
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/messages/${encodeURIComponent(peerUsername)}`);
      setMessages(data.messages || []);
    } catch (err) {
      setError(err.message || 'Could not load messages.');
    } finally {
      setLoading(false);
    }
  }, [peerUsername]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const handlers = useMemo(
    () => ({
      'message:new': (data) => {
        const m = data?.message;
        if (!m) return;
        if (
          m.sender_username === peerUsername ||
          m.recipient_username === peerUsername
        ) {
          setMessages((prev) => [...prev, m]);
        }
      },
    }),
    [peerUsername]
  );
  useGameSocket(handlers);

  if (!peerUsername) return null;

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) return;
    setSending(true);
    setError('');
    try {
      const data = await apiFetch('/api/messages', {
        method: 'POST',
        body: JSON.stringify({ recipient: peerUsername, body: trimmed }),
      });
      setMessages((prev) => [...prev, data.message]);
      setBody('');
    } catch (err) {
      setError(err.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-label={`Chat with ${peerUsername}`}
      style={{
        position: 'fixed',
        right: 16,
        bottom: 16,
        width: 340,
        maxWidth: 'calc(100vw - 32px)',
        zIndex: 55,
      }}
      className="card"
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
        <strong>Chat with @{peerUsername}</strong>
        <button type="button" className="btn btn-secondary" style={{ padding: '0.2rem 0.55rem' }} onClick={onClose}>
          Close
        </button>
      </div>

      {error && (
        <div className="alert alert-error" style={{ padding: '0.45rem 0.65rem', fontSize: '0.84rem' }}>
          {error}
        </div>
      )}

      <div
        style={{
          height: 240,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.4rem',
          padding: '0.5rem',
          background: 'var(--bg-input)',
          borderRadius: 'var(--radius)',
          marginBottom: '0.65rem',
        }}
      >
        {loading ? (
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>Loading...</p>
        ) : messages.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.86rem' }}>
            No messages yet. Say hello!
          </p>
        ) : (
          messages.map((m) => {
            const isMine = m.sender_id === user?.id;
            return (
              <div
                key={m.id}
                style={{
                  alignSelf: isMine ? 'flex-end' : 'flex-start',
                  maxWidth: '82%',
                  padding: '0.4rem 0.65rem',
                  borderRadius: 'var(--radius)',
                  background: isMine ? 'var(--accent)' : 'var(--bg-surface-2)',
                  color: isMine ? 'var(--accent-text)' : 'var(--text-primary)',
                  fontSize: '0.88rem',
                  wordBreak: 'break-word',
                }}
              >
                <div>{m.body}</div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} style={{ display: 'flex', gap: '0.4rem' }}>
        <input
          type="text"
          maxLength={1000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Write a message..."
          aria-label="Message text"
          style={{ flex: 1 }}
        />
        <button type="submit" className="btn btn-primary" disabled={sending}>
          Send
        </button>
      </form>
    </div>
  );
}
