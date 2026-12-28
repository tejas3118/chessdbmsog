import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGameSocket } from '../hooks/useGameSocket.js';
import { NotificationBell } from './social/NotificationBell.jsx';

function NavIcon({ name }) {
  const props = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': 'true',
    style: { flexShrink: 0 },
  };
  switch (name) {
    case 'home':
      return <svg {...props}><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>;
    case 'play':
      return <svg {...props}><polygon points="5 3 19 12 5 21 5 3" /></svg>;
    case 'archive':
      return <svg {...props}><polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" /></svg>;
    case 'leaderboard':
      return <svg {...props}><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>;
    case 'friends':
      return <svg {...props}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'clubs':
      return <svg {...props}><path d="M12 2l3 7h7l-5.5 4.5 2 7L12 16l-6.5 4.5 2-7L2 9h7z" /></svg>;
    case 'puzzles':
      return <svg {...props}><path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02Z" /></svg>;
    case 'analysis':
      return <svg {...props}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>;
    case 'reports':
      return <svg {...props}><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" /></svg>;
    case 'stats':
      return <svg {...props}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 17v-5" /><path d="M12 17V7" /><path d="M16 17v-3" /></svg>;
    case 'users':
      return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case 'profile':
      return <svg {...props}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
    case 'settings':
      return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
    case 'logout':
      return <svg {...props}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>;
    default:
      return <svg {...props}><circle cx="12" cy="12" r="4" /></svg>;
  }
}

export function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [incomingChallenge, setIncomingChallenge] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const searchWrapRef = useRef(null);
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

  useEffect(() => {
    const q = searchQ.trim();
    if (!q) {
      setSearchResults(null);
      return undefined;
    }
    const timer = setTimeout(() => {
      apiFetch(`/api/search?q=${encodeURIComponent(q)}`)
        .then((data) => setSearchResults(data))
        .catch(() => setSearchResults(null));
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQ]);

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

  const mainNav = [
    { label: 'Home', to: '/home', icon: 'home' },
    { label: 'Play', to: '/play', icon: 'play' },
    { label: 'Archive', to: '/games/archive', icon: 'archive' },
    { label: 'Leaderboard', to: '/leaderboard', icon: 'leaderboard' },
    { label: 'Friends', to: '/friends', icon: 'friends' },
    { label: 'Clubs', to: '/clubs', icon: 'clubs' },
    { label: 'Puzzles', to: '/puzzles', icon: 'puzzles' },
    { label: 'Analysis', to: '/analysis', icon: 'analysis' },
  ];

  const adminNav = [
    ...(['moderator', 'admin'].includes(user?.role)
      ? [{ label: 'Reports', to: '/admin/reports', icon: 'reports' }]
      : []),
    ...(user?.role === 'admin'
      ? [
          { label: 'Admin stats', to: '/admin/stats', icon: 'stats' },
          { label: 'Manage users', to: '/admin/users', icon: 'users' },
        ]
      : []),
  ];

  return (
    <div className="app-shell">
      <aside
        className={`sidebar ${sidebarOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}
        aria-label="Main navigation"
      >
        <div className="sidebar-header">
          <Link
            to="/home"
            className="brand"
            onClick={() => setSidebarOpen(false)}
            title="ChessDB"
          >
            <span className="brand-mark" aria-hidden="true">C</span>
            {!collapsed && <span>ChessDB</span>}
          </Link>
          <button
            type="button"
            className="collapse-btn"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? '»' : '«'}
          </button>
        </div>

        {!collapsed && (
          <div className="sidebar-search" ref={searchWrapRef}>
            <label htmlFor="sidebar-search-input" style={{ position: 'absolute', left: '-9999px' }}>
              Search users and clubs
            </label>
            <input
              id="sidebar-search-input"
              name="sidebarSearch"
              type="search"
              placeholder="Search..."
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
            />
            {searchResults && (searchResults.users.length > 0 || searchResults.clubs.length > 0) && (
              <div className="search-dropdown card" role="listbox" aria-label="Search results">
                {searchResults.users.length > 0 && (
                  <div>
                    <div className="search-group-label">Users</div>
                    {searchResults.users.map((u) => (
                      <Link
                        key={`u-${u.id}`}
                        to={`/member/${u.username}`}
                        className="search-result-item"
                        onClick={() => {
                          setSearchQ('');
                          setSearchResults(null);
                          setSidebarOpen(false);
                        }}
                      >
                        @{u.username}
                      </Link>
                    ))}
                  </div>
                )}
                {searchResults.clubs.length > 0 && (
                  <div>
                    <div className="search-group-label">Clubs</div>
                    {searchResults.clubs.map((c) => (
                      <Link
                        key={`c-${c.id}`}
                        to={`/club/${c.slug}`}
                        className="search-result-item"
                        onClick={() => {
                          setSearchQ('');
                          setSearchResults(null);
                          setSidebarOpen(false);
                        }}
                      >
                        {c.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <nav className="nav-list nav-scroll">
          {mainNav.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              title={item.label}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <NavIcon name={item.icon} />
              {!collapsed && <span className="nav-label">{item.label}</span>}
            </NavLink>
          ))}

          {adminNav.length > 0 && (
            <div className="nav-group">
              {!collapsed && <div className="nav-group-title">Admin</div>}
              {adminNav.map((item) => (
                <NavLink
                  key={item.label}
                  to={item.to}
                  title={item.label}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  <NavIcon name={item.icon} />
                  {!collapsed && <span className="nav-label">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          )}
        </nav>

        <div className="sidebar-footer">
          {user && (
            <div className="sidebar-notif-row">
              <NotificationBell />
            </div>
          )}
          <NavLink
            to={user ? `/member/${user.username}` : '/login'}
            title="Profile"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <NavIcon name="profile" />
            {!collapsed && <span className="nav-label">{user ? user.username : 'Profile'}</span>}
          </NavLink>
          <NavLink
            to="/settings"
            title="Settings"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <NavIcon name="settings" />
            {!collapsed && <span className="nav-label">Settings</span>}
          </NavLink>
          {user ? (
            <button
              type="button"
              className="nav-item nav-btn"
              title="Log out"
              onClick={handleLogout}
            >
              <NavIcon name="logout" />
              {!collapsed && <span className="nav-label">Log out</span>}
            </button>
          ) : (
            <NavLink
              to="/register"
              title="Sign up"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <NavIcon name="profile" />
              {!collapsed && <span className="nav-label">Sign up</span>}
            </NavLink>
          )}
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar mobile-only">
          <button
            type="button"
            className="menu-toggle"
            aria-label="Toggle navigation menu"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((v) => !v)}
          >
            Menu
          </button>
          <span style={{ fontWeight: 700 }}>ChessDB</span>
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
