import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/client.js';
import { useGameSocket } from '../../hooks/useGameSocket.js';

function formatNotificationText(n) {
  const p = n.payload || {};
  switch (n.type) {
    case 'moderation:warning':
      return `Moderation warning: ${p.reason || 'fair play'}`;
    case 'friend_request':
      return `${p.fromUsername || 'Someone'} sent you a friend request`;
    case 'friend_accepted':
      return `${p.username || 'Someone'} accepted your friend request`;
    case 'challenge_received':
      return `${p.fromUsername || 'A friend'} challenged you (${p.timeControlLabel || 'Live'})`;
    case 'message_received':
      return `New message from ${p.fromUsername || 'a friend'}`;
    default:
      return n.type;
  }
}

function getNotificationLink(n) {
  const p = n.payload || {};
  if (n.type === 'friend_request' || n.type === 'friend_accepted') return '/friends';
  if (n.type === 'message_received' && p.fromUsername) {
    return `/friends?chat=${encodeURIComponent(p.fromUsername)}`;
  }
  return '/friends';
}

export function NotificationBell({ compact = false }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const load = useCallback(async () => {
    try {
      const data = await apiFetch('/api/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore if not logged in
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handlers = useMemo(
    () => ({
      'notification:new': (data) => {
        if (data?.notification) {
          setNotifications((prev) => [data.notification, ...prev].slice(0, 30));
        }
        if (typeof data?.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        } else {
          setUnreadCount((c) => c + 1);
        }
      },
    }),
    []
  );
  useGameSocket(handlers);

  const handleMarkAllRead = async () => {
    try {
      const data = await apiFetch('/api/notifications/read', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setUnreadCount(data.unreadCount ?? 0);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
    } catch {
      // ignore
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        className="btn btn-secondary"
        aria-label={`Notifications (${unreadCount} unread)`}
        onClick={() => setOpen((v) => !v)}
        style={{ position: 'relative', padding: compact ? '0.4rem' : '0.35rem 0.45rem' }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            style={{
              position: 'absolute',
              top: '-0.4rem',
              right: '-0.4rem',
              display: 'grid',
              placeItems: 'center',
              minWidth: 18,
              height: 18,
              pointerEvents: 'none',
              background: 'var(--danger)',
              color: '#fff',
              borderRadius: 999,
              padding: '0 0.2rem',
              fontSize: '0.75rem',
              fontWeight: 800,
            }}
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className="card"
          role="dialog"
          aria-label="Notifications"
          style={{
            position: 'absolute',
            ...(compact ? { left: '110%', bottom: 0 } : { right: 0, top: '110%' }),
            width: 310,
            maxHeight: 380,
            overflowY: 'auto',
            zIndex: 60,
            padding: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
            <strong>Notifications</strong>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
              onClick={handleMarkAllRead}
            >
              Mark all read
            </button>
          </div>

          {notifications.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              No notifications yet.
            </p>
          ) : (
            <div className="grid" style={{ gap: '0.4rem' }}>
              {notifications.map((n) => (
                <Link
                  key={n.id}
                  to={getNotificationLink(n)}
                  onClick={() => setOpen(false)}
                  style={{
                    display: 'block',
                    padding: '0.5rem',
                    borderRadius: 'var(--radius)',
                    background: n.is_read ? 'transparent' : 'var(--bg-surface-2)',
                    color: 'var(--text-primary)',
                    fontSize: '0.86rem',
                    textDecoration: 'none',
                  }}
                >
                  <div>{formatNotificationText(n)}</div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    {n.created_at}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
