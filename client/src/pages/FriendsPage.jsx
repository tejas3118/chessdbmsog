import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import { DmDrawer } from '../components/social/DmDrawer.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useGameSocket } from '../hooks/useGameSocket.js';

export function FriendsPage() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialChat = searchParams.get('chat');

  const [tab, setTab] = useState('friends'); // friends | requests | find
  const [friends, setFriends] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [timeControls, setTimeControls] = useState([]);

  const [searchQ, setSearchQ] = useState('');
  const [friendFilter, setFriendFilter] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [chatPeer, setChatPeer] = useState(initialChat || null);

  // Challenge modal
  const [challengeTarget, setChallengeTarget] = useState(null);
  const [selectedTcId, setSelectedTcId] = useState('');
  const [isRated, setIsRated] = useState(true);

  const loadFriendsAndRequests = useCallback(async () => {
    try {
      const [fData, rData] = await Promise.all([
        apiFetch('/api/friends'),
        apiFetch('/api/friends/requests'),
      ]);
      setFriends(fData.friends || []);
      setRequests({
        incoming: rData.incoming || [],
        outgoing: rData.outgoing || [],
      });
    } catch (err) {
      setNotice({ type: 'error', text: err.message || 'Failed to load friends.' });
    }
  }, []);

  useEffect(() => {
    loadFriendsAndRequests();
    apiFetch('/api/challenges/time-controls')
      .then((tcData) => {
        const tcs = tcData.timeControls || [];
        setTimeControls(tcs);
        if (tcs.length > 0) {
          setSelectedTcId((prev) => prev || String(tcs[0].id));
        }
      })
      .catch(() => {});
  }, [loadFriendsAndRequests]);

  const socketHandlers = useMemo(
    () => ({
      'notification:new': (data) => {
        const t = data?.notification?.type;
        if (t === 'friend_request' || t === 'friend_accepted') {
          loadFriendsAndRequests();
        }
      },
    }),
    [loadFriendsAndRequests]
  );
  useGameSocket(socketHandlers);

  useEffect(() => {
    if (initialChat) setChatPeer(initialChat);
  }, [initialChat]);

  const handleSearch = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    if (!searchQ.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const data = await apiFetch(
        `/api/users/search?q=${encodeURIComponent(searchQ.trim())}`
      );
      setSearchResults((data.users || []).filter((u) => u.id !== user?.id));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSendRequest = async (username) => {
    setNotice({ type: '', text: '' });
    try {
      const data = await apiFetch('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ username }),
      });
      setNotice({
        type: 'success',
        text: data.autoAccepted
          ? `You and ${username} are now friends!`
          : `Friend request sent to ${username}.`,
      });
      await loadFriendsAndRequests();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleAccept = async (id) => {
    try {
      await apiFetch(`/api/friends/${id}/accept`, { method: 'POST' });
      setNotice({ type: 'success', text: 'Friend request accepted.' });
      await loadFriendsAndRequests();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDecline = async (id) => {
    try {
      await apiFetch(`/api/friends/${id}/decline`, { method: 'POST' });
      setNotice({ type: 'success', text: 'Friend request declined.' });
      await loadFriendsAndRequests();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleRemove = async (friendId) => {
    try {
      await apiFetch(`/api/friends/${friendId}`, { method: 'DELETE' });
      setNotice({ type: 'success', text: 'Friend removed.' });
      await loadFriendsAndRequests();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCopyFriendLink = async () => {
    const link = `${window.location.origin}/member/${user?.username}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice({ type: 'success', text: `Copied profile link: ${link}` });
    } catch {
      setNotice({ type: 'error', text: 'Could not copy link.' });
    }
  };

  const handleSendChallenge = async (e) => {
    e.preventDefault();
    if (!challengeTarget) return;
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/challenges', {
        method: 'POST',
        body: JSON.stringify({
          time_control_id: Number(selectedTcId),
          is_rated: isRated,
          target_user_id: challengeTarget.id,
        }),
      });
      setNotice({
        type: 'success',
        text: `Challenge sent to ${challengeTarget.username}!`,
      });
      setChallengeTarget(null);
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const incomingCount = requests.incoming.length;

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Friends</h1>
        <button type="button" className="btn btn-secondary" onClick={handleCopyFriendLink}>
          Copy Friend Link
        </button>
      </div>

      {notice.text && (
        <div
          className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}
          role="alert"
        >
          {notice.text}
        </div>
      )}

      <div className="tabs" role="tablist">
        <button
          type="button"
          className={`tab-btn ${tab === 'friends' ? 'active' : ''}`}
          onClick={() => setTab('friends')}
        >
          Friends ({friends.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'requests' ? 'active' : ''}`}
          onClick={() => setTab('requests')}
        >
          Requests {incomingCount > 0 ? `(${incomingCount})` : ''}
        </button>
        <button
          type="button"
          className={`tab-btn ${tab === 'find' ? 'active' : ''}`}
          onClick={() => setTab('find')}
        >
          Add Friend
        </button>
      </div>

      {tab === 'friends' && (
        <div className="card">
          {friends.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              No friends yet. Use the &quot;Add Friend&quot; tab to search for players!
            </p>
          ) : (
            <div className="grid" style={{ gap: '0.75rem' }}>
              <input
                className="input"
                type="search"
                placeholder="Search friends by name or username..."
                value={friendFilter}
                onChange={(e) => setFriendFilter(e.target.value)}
                aria-label="Search friends"
              />
              {friends
                .filter((f) => {
                  const q = friendFilter.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    f.username.toLowerCase().includes(q) ||
                    (f.display_name || '').toLowerCase().includes(q)
                  );
                })
                .map((f) => (
                <div
                  key={f.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0.85rem',
                    background: 'var(--bg-surface-2)',
                    borderRadius: 'var(--radius)',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <Avatar url={f.avatar_url} name={f.display_name || f.username} size={36} />
                    <span
                      title={f.online ? 'Online' : 'Offline'}
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: f.online ? 'var(--accent)' : 'var(--text-muted)',
                        display: 'inline-block',
                      }}
                    />
                    <Link to={`/member/${f.username}`}>
                      <strong>{f.display_name}</strong> (@{f.username})
                    </Link>
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => setChatPeer(f.username)}
                    >
                      Message
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => setChallengeTarget(f)}
                    >
                      Challenge
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleRemove(f.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div className="grid grid-2">
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Incoming</h2>
            {requests.incoming.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>No incoming requests.</p>
            ) : (
              <div className="grid" style={{ gap: '0.5rem' }}>
                {requests.incoming.map((r) => (
                  <div
                    key={r.id}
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
                      <strong>{r.username}</strong>
                    </span>
                    <div style={{ display: 'flex', gap: '0.35rem' }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleAccept(r.id)}
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleDecline(r.id)}
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Sent</h2>
            {requests.outgoing.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>No pending sent requests.</p>
            ) : (
              <div className="grid" style={{ gap: '0.5rem' }}>
                {requests.outgoing.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: '0.55rem 0.75rem',
                      background: 'var(--bg-surface-2)',
                      borderRadius: 'var(--radius)',
                    }}
                  >
                    <strong>{r.username}</strong> · Pending
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'find' && (
        <div className="card">
          <form onSubmit={handleSearch} style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search by username prefix..."
              aria-label="Search username"
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-primary">
              Search
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="grid" style={{ gap: '0.5rem' }}>
              {searchResults.map((u) => (
                <div
                  key={u.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.55rem 0.75rem',
                    background: 'var(--bg-surface-2)',
                    borderRadius: 'var(--radius)',
                  }}
                >
                  <Link to={`/member/${u.username}`}>
                    <strong>{u.display_name}</strong> (@{u.username})
                  </Link>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleSendRequest(u.username)}
                  >
                    Add Friend
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {challengeTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Challenge ${challengeTarget.username}`}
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
          <form className="card" style={{ maxWidth: 380, width: '100%' }} onSubmit={handleSendChallenge}>
            <h2 style={{ marginTop: 0 }}>Challenge @{challengeTarget.username}</h2>
            <div className="form-group">
              <label htmlFor="fc-tc">Time Control</label>
              <select
                id="fc-tc"
                value={selectedTcId}
                onChange={(e) => setSelectedTcId(e.target.value)}
              >
                {timeControls.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.label} ({tc.time_class})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <input
                id="fc-rated"
                type="checkbox"
                checked={isRated}
                onChange={(e) => setIsRated(e.target.checked)}
              />
              <label htmlFor="fc-rated" style={{ margin: 0 }}>
                Rated
              </label>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary">
                Send Challenge
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setChallengeTarget(null)}
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <DmDrawer
        peerUsername={chatPeer}
        onClose={() => {
          setChatPeer(null);
          if (searchParams.has('chat')) {
            searchParams.delete('chat');
            setSearchParams(searchParams);
          }
        }}
      />
    </div>
  );
}
