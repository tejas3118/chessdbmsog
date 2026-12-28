import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import Avatar from '../components/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useGameSocket } from '../hooks/useGameSocket.js';

export function ClubDetailPage() {
  const { slug } = useParams();
  const { user } = useAuth();

  const [tab, setTab] = useState('about'); // about | members | posts
  const [detail, setDetail] = useState(null);
  const [posts, setPosts] = useState([]);
  const [postsCursor, setPostsCursor] = useState(null);
  const [postBody, setPostBody] = useState('');
  const [messages, setMessages] = useState([]);
  const [chatBody, setChatBody] = useState('');
  const [chatError, setChatError] = useState('');

  const [editingDesc, setEditingDesc] = useState(false);
  const [descInput, setDescInput] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '' });

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch(`/api/clubs/${encodeURIComponent(slug)}`);
      setDetail(data);
      setDescInput(data.club?.description || '');
    } catch (err) {
      setError(err.message || 'Club not found.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  const loadPosts = useCallback(
    async (cursor = null, append = false) => {
      if (!detail?.isMember) return;
      try {
        const params = new URLSearchParams({ limit: '20' });
        if (cursor) params.set('cursor', cursor);
        const data = await apiFetch(
          `/api/clubs/${encodeURIComponent(slug)}/posts?${params.toString()}`
        );
        setPosts((prev) => (append ? [...prev, ...(data.items || [])] : data.items || []));
        setPostsCursor(data.nextCursor || null);
      } catch {
        // non-members get 403 CLUB_MEMBERS_ONLY
      }
    },
    [slug, detail?.isMember]
  );

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (tab === 'posts' && detail?.isMember) {
      loadPosts(null, false);
    }
  }, [tab, detail?.isMember, loadPosts]);

  const loadMessages = useCallback(async () => {
    if (!detail?.isMember) return;
    try {
      const data = await apiFetch(`/api/clubs/${encodeURIComponent(slug)}/messages?limit=50`);
      setMessages(data.messages || []);
    } catch {
      // non-members get 403
    }
  }, [slug, detail?.isMember]);

  useEffect(() => {
    if (tab === 'chat' && detail?.isMember) {
      loadMessages();
    }
  }, [tab, detail?.isMember, loadMessages]);

  const socketHandlers = useMemo(
    () => ({
      'club:message': (payload) => {
        if (payload?.clubId === detail?.club?.id && payload?.message) {
          setMessages((prev) =>
            prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
          );
        }
      },
    }),
    [detail?.club?.id]
  );
  const { emit } = useGameSocket(socketHandlers);

  useEffect(() => {
    const clubId = detail?.club?.id;
    if (tab === 'chat' && detail?.isMember && clubId) {
      emit('club:join', { clubId });
      return () => {
        emit('club:leave', { clubId });
      };
    }
    return undefined;
  }, [tab, detail?.isMember, detail?.club?.id, emit]);

  const handleSendChat = async (e) => {
    e.preventDefault();
    setChatError('');
    const trimmed = chatBody.trim();
    if (!trimmed) return;
    try {
      const data = await apiFetch(`/api/clubs/${encodeURIComponent(slug)}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: trimmed }),
      });
      setChatBody('');
      if (data?.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
      }
    } catch (err) {
      setChatError(err.message || 'Failed to send message.');
    }
  };

  const handleJoin = async () => {
    setNotice({ type: '', text: '' });
    try {
      await apiFetch(`/api/clubs/${encodeURIComponent(slug)}/join`, { method: 'POST' });
      setNotice({ type: 'success', text: 'Joined club!' });
      await loadDetail();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleLeave = async () => {
    setNotice({ type: '', text: '' });
    try {
      await apiFetch(`/api/clubs/${encodeURIComponent(slug)}/leave`, { method: 'POST' });
      setNotice({ type: 'success', text: 'Left club.' });
      setPosts([]);
      await loadDetail();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleSaveDesc = async (e) => {
    e.preventDefault();
    try {
      await apiFetch(`/api/clubs/${encodeURIComponent(slug)}`, {
        method: 'PATCH',
        body: JSON.stringify({ description: descInput }),
      });
      setEditingDesc(false);
      setNotice({ type: 'success', text: 'Description updated.' });
      await loadDetail();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleMemberAction = async (targetUserId, action) => {
    setNotice({ type: '', text: '' });
    try {
      await apiFetch(
        `/api/clubs/${encodeURIComponent(slug)}/members/${targetUserId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ action }),
        }
      );
      await loadDetail();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleCreatePost = async (e) => {
    e.preventDefault();
    if (!postBody.trim()) return;
    setNotice({ type: '', text: '' });
    try {
      const data = await apiFetch(`/api/clubs/${encodeURIComponent(slug)}/posts`, {
        method: 'POST',
        body: JSON.stringify({ body: postBody.trim() }),
      });
      setPosts((prev) => [data.post, ...prev]);
      setPostBody('');
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDeletePost = async (postId) => {
    try {
      await apiFetch(`/api/clubs/${encodeURIComponent(slug)}/posts/${postId}`, {
        method: 'DELETE',
      });
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  if (loading) return <div className="card">Loading club...</div>;

  if (error || !detail) {
    return (
      <div className="card">
        <h1 style={{ marginTop: 0 }}>Club Not Found</h1>
        <p className="alert alert-error">{error}</p>
        <Link to="/clubs" className="btn btn-secondary">
          Back to Clubs
        </Link>
      </div>
    );
  }

  const { club, leaders, members, isMember, myRole } = detail;
  const canManage = myRole === 'owner' || myRole === 'admin';

  return (
    <div className="grid" style={{ gap: '1.25rem' }}>
      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <Avatar url={club.emblem_url} name={club.name} size={56} shape="square" />
            <div>
              <h1 style={{ margin: '0 0 0.25rem' }}>{club.name}</h1>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                {club.member_count} members
                {club.country_code ? ` · ${club.country_code}` : ''} · Owner: @{club.owner_username}
              </p>
            </div>
          </div>
          {user && (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              {!isMember ? (
                <button type="button" className="btn btn-primary" onClick={handleJoin}>
                  Join Club
                </button>
              ) : myRole !== 'owner' ? (
                <button type="button" className="btn btn-secondary" onClick={handleLeave}>
                  Leave Club
                </button>
              ) : (
                <span className="badge-soon">Owner</span>
              )}
            </div>
          )}
        </div>
      </section>

      {notice.text && (
        <div className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {notice.text}
        </div>
      )}

      <div className="tabs" role="tablist">
        {(isMember ? ['about', 'members', 'posts', 'chat'] : ['about', 'members', 'posts']).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`tab-btn ${tab === t ? 'active' : ''}`}
            onClick={() => setTab(t)}
            style={{ textTransform: 'capitalize' }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'about' && (
        <div className="grid" style={{ gap: '1rem' }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>About</h2>
              {canManage && !editingDesc && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingDesc(true)}
                >
                  Edit Description
                </button>
              )}
            </div>

            {editingDesc ? (
              <form onSubmit={handleSaveDesc}>
                <div className="form-group">
                  <textarea
                    rows={3}
                    value={descInput}
                    onChange={(e) => setDescInput(e.target.value)}
                    required
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="submit" className="btn btn-primary">
                    Save
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setEditingDesc(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <p style={{ margin: 0 }}>{club.description}</p>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Leadership</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {leaders.map((l) => (
                <Link
                  key={l.user_id}
                  to={`/member/${l.username}`}
                  className="btn btn-secondary"
                >
                  @{l.username} ({l.role})
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'members' && (
        <div className="card">
          <div className="grid" style={{ gap: '0.5rem' }}>
            {members.map((m) => (
              <div
                key={m.user_id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '0.6rem 0.8rem',
                  background: 'var(--bg-surface-2)',
                  borderRadius: 'var(--radius)',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                }}
              >
                <div>
                  <Link to={`/member/${m.username}`}>
                    <strong>{m.display_name}</strong> (@{m.username})
                  </Link>{' '}
                  <span className="badge-soon" style={{ marginLeft: '0.4rem' }}>
                    {m.role}
                  </span>
                </div>

                {canManage && m.role !== 'owner' && (
                  <div style={{ display: 'flex', gap: '0.35rem' }}>
                    {m.role === 'member' && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleMemberAction(m.user_id, 'promote')}
                      >
                        Promote to Admin
                      </button>
                    )}
                    {myRole === 'owner' && m.role === 'admin' && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleMemberAction(m.user_id, 'demote')}
                      >
                        Demote
                      </button>
                    )}
                    {(myRole === 'owner' || m.role === 'member') && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleMemberAction(m.user_id, 'remove')}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'posts' && (
        <div className="grid" style={{ gap: '1rem' }}>
          {!isMember ? (
            <div className="card" style={{ textAlign: 'center', padding: '2rem' }}>
              <h2 style={{ marginTop: 0 }}>Members Only</h2>
              <p style={{ color: 'var(--text-secondary)' }}>
                Join this club to view posts and participate in discussions.
              </p>
              {user ? (
                <button type="button" className="btn btn-primary" onClick={handleJoin}>
                  Join Club
                </button>
              ) : (
                <Link to="/login" className="btn btn-primary">
                  Log in to Join
                </Link>
              )}
            </div>
          ) : (
            <>
              <form className="card" onSubmit={handleCreatePost}>
                <div className="form-group" style={{ marginBottom: '0.5rem' }}>
                  <label htmlFor="club-post-body">New Post</label>
                  <textarea
                    id="club-post-body"
                    rows={2}
                    maxLength={2000}
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    placeholder="Write something to the club..."
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  Post
                </button>
              </form>

              <div className="card">
                {posts.length === 0 ? (
                  <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                    No posts yet. Start the conversation!
                  </p>
                ) : (
                  <div className="grid" style={{ gap: '0.65rem' }}>
                    {posts.map((p) => {
                      const canDelete = p.author_id === user?.id || canManage;
                      return (
                        <div
                          key={p.id}
                          style={{
                            padding: '0.75rem',
                            background: 'var(--bg-surface-2)',
                            borderRadius: 'var(--radius)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                            <span>
                              <strong>@{p.author_username}</strong>{' '}
                              {p.author_role && (
                                <span className="badge-soon">{p.author_role}</span>
                              )}{' '}
                              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                                {p.created_at}
                              </span>
                            </span>
                            {canDelete && (
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                                onClick={() => handleDeletePost(p.id)}
                              >
                                Delete
                              </button>
                            )}
                          </div>
                          <div style={{ whiteSpace: 'pre-wrap' }}>{p.body}</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {postsCursor && (
                  <div style={{ marginTop: '0.75rem', textAlign: 'center' }}>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => loadPosts(postsCursor, true)}
                    >
                      Load More Posts
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'chat' && isMember && (
        <div className="card" style={{ display: 'grid', gap: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Club Chat</h2>
          {chatError && <div className="alert alert-error">{chatError}</div>}
          <div
            style={{
              maxHeight: 360,
              overflowY: 'auto',
              display: 'grid',
              gap: '0.5rem',
              padding: '0.5rem',
              background: 'var(--bg-surface-2)',
              borderRadius: 'var(--radius)',
            }}
          >
            {messages.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)' }}>No messages yet. Say hello!</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} style={{ display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
                  <Avatar url={m.avatar_url} name={m.display_name || m.username} size={28} />
                  <div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      <strong>{m.display_name || m.username}</strong>{' '}
                      <span style={{ color: 'var(--text-muted)' }}>
                        {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>
                  </div>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleSendChat} style={{ display: 'flex', gap: '0.5rem' }}>
            <input
              className="input"
              type="text"
              placeholder="Write a message (max 500 chars)..."
              value={chatBody}
              onChange={(e) => setChatBody(e.target.value)}
              maxLength={500}
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-primary" disabled={!chatBody.trim()}>
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
