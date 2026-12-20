import { useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGameSocket } from '../hooks/useGameSocket.js';
import { NotificationBell } from './social/NotificationBell.jsx';

export function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [incomingChallenge, setIncomingChallenge] = useState(null);
  const navigate = useNavigate();

  const socketHandlers = useMemo(
    () => ({
      'challenge:received': (data) => {
        setIncomingChallenge(data);
      },
      'game:start': (data) => {
        setIncomingChallenge(null);
        navigate(`/game/${data.gameId}`);
      },
    }),
    [navigate]
  );
  useGameSocket(user ? socketHandlers : {});

  const handleAcceptChallenge = async () => {
    if (!incomingChallenge) return;
    try {
      const data = await apiFetch(
        `/api/challenges/${incomingChallenge.challengeId}/accept`,
        { method: 'POST' }
      );
      setIncomingChallenge(null);
      if (data.game?.gameId) {
        navigate(`/game/${data.game.gameId}`);
      }
    } catch {
      setIncomingChallenge(null);
    }
  };

  const handleDeclineChallenge = async () => {
    if (!incomingChallenge) return;
    try {
      await apiFetch(`/api/challenges/${incomingChallenge.challengeId}/cancel`, {
        method: 'POST',
      });
    } finally {
      setIncomingChallenge(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Home', to: '/home', enabled: true },
    { label: 'Play', to: '/play', enabled: true },
    { label: 'Archive', to: '/games/archive', enabled: true },
    { label: 'Leaderboard', to: '/leaderboard', enabled: true },
    { label: 'Friends', to: '/friends', enabled: true },
    { label: 'Clubs', to: '/clubs', enabled: true },
    { label: 'Puzzles', to: '/puzzles', enabled: true },
    { label: 'Analysis', to: '/analysis', enabled: true },
    { label: 'Profile', to: user ? `/member/${user.username}` : '/login', enabled: true },
    { label: 'Settings', to: '/settings', enabled: true },
    ...(['moderator', 'admin'].includes(user?.role) ? [{ label: 'Reports', to: '/admin/reports', enabled: true }] : []),
    ...(user?.role === 'admin' ? [
      { label: 'Admin stats', to: '/admin/stats', enabled: true },
      { label: 'Manage users', to: '/admin/users', enabled: true },
    ] : []),
  ];

  return (
    <div className="app-shell">
      <aside
        className={`sidebar ${sidebarOpen ? 'open' : ''}`}
        aria-label="Main navigation"
      >
        <Link
          to="/home"
          className="brand"
          onClick={() => setSidebarOpen(false)}
        >
          <span className="brand-mark" aria-hidden="true">
            C
          </span>
          <span>ChessDB</span>
        </Link>

        <nav className="nav-list">
          {navItems.map((item) =>
            item.enabled ? (
              <NavLink
                key={item.label}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `nav-item ${isActive ? 'active' : ''}`
                }
              >
                <span>{item.label}</span>
              </NavLink>
            ) : (
              <span
                key={item.label}
                className="nav-item disabled"
                aria-disabled="true"
                title={`${item.label} is coming soon`}
              >
                <span>{item.label}</span>
                <span className="badge-soon">Soon</span>
              </span>
            )
          )}
        </nav>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <button
            type="button"
            className="menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((v) => !v)}
          >
            Menu
          </button>

          <div className="user-menu">
            {user ? (
              <>
                <NotificationBell />
                <Link to={`/member/${user.username}`}>
                  <strong>{user.display_name}</strong> (@{user.username})
                </Link>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleLogout}
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-secondary">
                  Log in
                </Link>
                <Link to="/register" className="btn btn-primary">
                  Sign up
                </Link>
              </>
            )}
          </div>
        </header>

        <main className="content">
          {incomingChallenge && (
            <div
              className="alert alert-success"
              role="alert"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <span>
                <strong>@{incomingChallenge.fromUsername}</strong> challenged you to{' '}
                {incomingChallenge.timeControlLabel} (
                {incomingChallenge.isRated ? 'Rated' : 'Casual'})
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="button" className="btn btn-primary" onClick={handleAcceptChallenge}>
                  Accept
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleDeclineChallenge}>
                  Decline
                </button>
              </div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  );
}
