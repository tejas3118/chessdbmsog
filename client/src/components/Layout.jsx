import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGameSocket } from '../hooks/useGameSocket.js';
import { NotificationBell } from './social/NotificationBell.jsx';
import Avatar from './Avatar.jsx';

function NavIcon({ name, size = 22 }) {
  const colors = {
    home: '#81b64c',
    play: '#81b64c',
    puzzles: '#f59e0b',
    learn: '#38bdf8',
    train: '#a78bfa',
    watch: '#fb7185',
    community: '#34d399',
    other: '#9ca3af',
    trial: '#38bdf8',
    archive: '#60a5fa',
    leaderboard: '#fbbf24',
    friends: '#34d399',
    clubs: '#f472b6',
    analysis: '#a78bfa',
    bots: '#38bdf8',
    daily: '#81b64c',
    reports: '#f87171',
    stats: '#38bdf8',
    users: '#fbbf24',
    profile: '#e5e7eb',
    settings: '#9ca3af',
    messages: '#9ca3af',
    logout: '#f87171',
  };
  const props = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: colors[name] || '#9ca3af',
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
      return <svg {...props}><polygon points="6 4 20 12 6 20 6 4" fill={colors.play} fillOpacity="0.22" /></svg>;
    case 'puzzles':
      return <svg {...props}><path d="M19.4 7.8a1 1 0 0 0 .3.9l1.6 1.6a2.4 2.4 0 0 1 0 3.4l-1.6 1.6a1 1 0 0 1-.9.3" /><rect x="4" y="4" width="16" height="16" rx="3" /></svg>;
    case 'learn':
      return <svg {...props}><path d="M22 10v6M2 10l10-5 10 5-10 5z" /><path d="M6 12v5c3 3 9 3 12 0v-5" /></svg>;
    case 'train':
      return <svg {...props}><path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12" /></svg>;
    case 'watch':
      return <svg {...props}><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>;
    case 'community':
      return <svg {...props}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'other':
      return <svg {...props}><circle cx="5" cy="12" r="1.5" fill={colors.other} /><circle cx="12" cy="12" r="1.5" fill={colors.other} /><circle cx="19" cy="12" r="1.5" fill={colors.other} /></svg>;
    case 'trial':
      return <svg {...props}><polygon points="12 2 22 9 12 22 2 9 12 2" fill={colors.trial} fillOpacity="0.2" /></svg>;
    case 'archive':
      return <svg {...props}><polyline points="21 8 21 21 3 21 3 8" /><rect x="1" y="3" width="22" height="5" /><line x1="10" y1="12" x2="14" y2="12" /></svg>;
    case 'leaderboard':
      return <svg {...props}><line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" /></svg>;
    case 'friends':
      return <svg {...props}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case 'clubs':
      return <svg {...props}><path d="M12 2l3 7h7l-5.5 4.5 2 7L12 16l-6.5 4.5 2-7L2 9h7z" /></svg>;
    case 'analysis':
      return <svg {...props}><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>;
    case 'bots':
      return <svg {...props}><rect x="4" y="8" width="16" height="12" rx="2" /><path d="M12 2v6M9 14h.01M15 14h.01" /></svg>;
    case 'daily':
      return <svg {...props}><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>;
    case 'reports':
      return <svg {...props}><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" /></svg>;
    case 'stats':
      return <svg {...props}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M8 17v-5" /><path d="M12 17V7" /><path d="M16 17v-3" /></svg>;
    case 'users':
      return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case 'profile':
      return <svg {...props}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>;
    case 'messages':
      return <svg {...props}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m4 7 8 6 8-6" /></svg>;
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
  const [gearMenuOpen, setGearMenuOpen] = useState(false);
  const [activeFlyout, setActiveFlyout] = useState(null);
  const [mobileExpanded, setMobileExpanded] = useState(null);
  const [incomingChallenge, setIncomingChallenge] = useState(null);
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const searchWrapRef = useRef(null);
  const sidebarRef = useRef(null);
  const gearMenuRef = useRef(null);
  const closeTimerRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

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

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveFlyout(null);
        setSidebarOpen(false);
        setGearMenuOpen(false);
      }
    };
    const handleClickOutside = (e) => {
      if (sidebarRef.current && !sidebarRef.current.contains(e.target)) {
        setActiveFlyout(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (!gearMenuOpen) return undefined;
    const dismissOutsideGearMenu = (event) => {
      if (!gearMenuRef.current?.contains(event.target)) setGearMenuOpen(false);
    };
    document.addEventListener('pointerdown', dismissOutsideGearMenu);
    return () => document.removeEventListener('pointerdown', dismissOutsideGearMenu);
  }, [gearMenuOpen]);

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

  const adminItems = useMemo(() => {
    const items = [];
    if (['moderator', 'admin'].includes(user?.role)) {
      items.push({ label: 'Reports', to: '/admin/reports', icon: 'reports' });
    }
    if (user?.role === 'admin') {
      items.push(
        { label: 'Admin stats', to: '/admin/stats', icon: 'stats' },
        { label: 'Manage users', to: '/admin/users', icon: 'users' }
      );
    }
    return items;
  }, [user?.role]);

  const navCategories = useMemo(
    () => [
      {
        key: 'play',
        label: 'Play',
        to: '/play',
        icon: 'play',
        matchPaths: ['/play', '/games/archive'],
        items: [
          { label: 'Play Online', to: '/play/online', icon: 'play' },
          { label: 'Play Bots', to: '/play/computer', icon: 'bots' },
          { label: 'Play Coach', to: '/play/coach', icon: 'learn' },
          { divider: true },
          { label: 'Stats', disabled: true, icon: 'stats' },
          { label: 'Tournaments', disabled: true, icon: 'leaderboard' },
          { label: 'Variants', to: '/variants', icon: 'puzzles' },
          { label: 'Game History', to: '/games/archive', icon: 'archive' },
        ],
      },
      {
        key: 'puzzles',
        label: 'Puzzles',
        icon: 'puzzles',
        matchPaths: ['/puzzles'],
        items: [
          { label: 'Puzzles', to: '/puzzles', icon: 'puzzles' },
          { label: 'Daily Puzzle', to: '/puzzles/daily', icon: 'daily' },
          { label: 'Puzzle Rush', to: '/puzzles/rush', icon: 'puzzles' },
          { label: 'Puzzle Battle', disabled: true, icon: 'puzzles' },
          { label: 'Custom Puzzles', to: '/puzzles/custom', icon: 'puzzles' },
        ],
      },
      {
        key: 'learn',
        label: 'Learn',
        icon: 'learn',
        matchPaths: [],
        items: [
          { label: 'Lessons', to: '/learn', icon: 'learn' },
          { label: 'Play Coach', to: '/play/coach', icon: 'learn' },
          { label: 'Openings', to: '/learn/openings', icon: 'learn' },
        ],
      },
      {
        key: 'train',
        label: 'Train',
        icon: 'train',
        matchPaths: ['/analysis'],
        items: [
          { label: 'Courses', disabled: true, icon: 'learn' },
          { label: 'Analysis', to: '/analysis', icon: 'analysis' },
          { label: 'Classroom', disabled: true, icon: 'learn' },
          { label: 'Endgames', disabled: true, icon: 'train' },
          { label: 'Practice', disabled: true, icon: 'train' },
          { label: 'Aimchess', disabled: true, icon: 'stats' },
        ],
      },
      {
        key: 'watch',
        label: 'Watch',
        icon: 'watch',
        matchPaths: ['/watch'],
        items: [
          { label: 'Videos', to: '/watch/videos', icon: 'watch' },
          { label: 'Live Games', disabled: true, icon: 'watch' },
        ],
      },
      {
        key: 'community',
        label: 'Community',
        icon: 'community',
        matchPaths: ['/friends', '/clubs', '/leaderboard'],
        items: [
          { label: 'Friends', to: '/friends', icon: 'friends' },
          { label: 'Clubs', to: '/clubs', icon: 'clubs' },
          { label: 'Local Chess', disabled: true, icon: 'community' },
          { label: 'Members', disabled: true, icon: 'users' },
          { label: 'Coaches', disabled: true, icon: 'learn' },
          { divider: true },
          { label: 'Top Players', disabled: true, icon: 'leaderboard' },
          { label: 'Chess Ratings', disabled: true, icon: 'stats' },
          { label: 'Leaderboards', to: '/leaderboard', icon: 'leaderboard' },
          { divider: true },
          { label: 'Chess Today', disabled: true, icon: 'watch' },
          { label: 'News', disabled: true, icon: 'archive' },
          { label: 'Articles', disabled: true, icon: 'archive' },
          { label: 'Blogs', disabled: true, icon: 'archive' },
          { label: 'Forums', disabled: true, icon: 'community' },
        ],
      },
      {
        key: 'other',
        label: 'Other',
        icon: 'other',
        matchPaths: ['/admin'],
        items: [
          { label: 'Archive', to: '/games/archive', icon: 'archive' },
          ...(adminItems.length > 0 ? [{ divider: true }, ...adminItems] : []),
        ],
      },
      {
        key: 'trial',
        label: 'Free Trial',
        icon: 'trial',
        disabled: true,
        isTrial: true,
      },
    ],
    [adminItems]
  );

  const openFlyout = (key) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setActiveFlyout(key);
  };

  const scheduleCloseFlyout = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setActiveFlyout(null);
    }, 120);
  };

  const currentFlyoutCat = navCategories.find((c) => c.key === activeFlyout && c.items);

  return (
    <div className="app-shell">
      <aside
        ref={sidebarRef}
        className={`sidebar ${sidebarOpen ? 'open' : ''} ${collapsed ? 'collapsed' : ''}`}
        aria-label="Main navigation"
        onMouseLeave={scheduleCloseFlyout}
      >
        <div className="sidebar-header">
          <Link
            to="/home"
            className="brand"
            onClick={() => {
              setSidebarOpen(false);
              setActiveFlyout(null);
            }}
            title="ChessDB Home"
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

        <nav className="nav-list">
          {navCategories.map((cat) => {
            const isActive = cat.matchPaths?.some((p) => location.pathname.startsWith(p));
            const isExpanded = mobileExpanded === cat.key;

            if (cat.disabled) {
              return (
                <button
                  key={cat.key}
                  type="button"
                  disabled
                  className={`nav-item nav-btn ${cat.isTrial ? 'nav-trial' : ''}`}
                  title={`${cat.label} — Soon`}
                >
                  <NavIcon name={cat.icon} />
                  {!collapsed && (
                    <span className="nav-label">
                      {cat.label} <small className="nav-soon">Soon</small>
                    </span>
                  )}
                </button>
              );
            }

            return (
              <div
                key={cat.key}
                className="nav-cat-wrap"
                onMouseEnter={() => openFlyout(cat.key)}
                onFocus={() => openFlyout(cat.key)}
              >
                <button
                  type="button"
                  className={`nav-item nav-btn ${isActive ? 'active' : ''}`}
                  aria-expanded={activeFlyout === cat.key || isExpanded}
                  title={cat.label}
                  onClick={() => {
                    if (cat.to) {
                      navigate(cat.to);
                      setSidebarOpen(false);
                      setActiveFlyout(null);
                    } else {
                      setActiveFlyout((prev) => (prev === cat.key ? null : cat.key));
                    }
                    setMobileExpanded((prev) => (prev === cat.key ? null : cat.key));
                  }}
                >
                  <NavIcon name={cat.icon} />
                  {!collapsed && <span className="nav-label">{cat.label}</span>}
                </button>

                {/* Mobile accordion */}
                {isExpanded && cat.items && (
                  <div className="mobile-accordion">
                    {cat.items.map((item, idx) =>
                      item.divider ? (
                        <div key={`div-${idx}`} className="flyout-divider" />
                      ) : item.disabled ? (
                        <span key={item.label} className="flyout-item disabled">
                          <NavIcon name={item.icon} size={18} />
                          <span>{item.label}</span>
                          <small className="nav-soon">Soon</small>
                        </span>
                      ) : (
                        <Link
                          key={item.label}
                          to={item.to}
                          className="flyout-item"
                          onClick={() => {
                            setSidebarOpen(false);
                            setMobileExpanded(null);
                          }}
                        >
                          <NavIcon name={item.icon} size={18} />
                          <span>{item.label}</span>
                        </Link>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Desktop Flyout */}
        {currentFlyoutCat && (
          <div
            className="sidebar-flyout"
            role="menu"
            aria-label={currentFlyoutCat.label}
            onMouseEnter={() => openFlyout(currentFlyoutCat.key)}
            onMouseLeave={scheduleCloseFlyout}
          >
            {currentFlyoutCat.items.map((item, idx) =>
              item.divider ? (
                <div key={`div-${idx}`} className="flyout-divider" />
              ) : item.disabled ? (
                <button
                  key={item.label}
                  type="button"
                  disabled
                  className="flyout-item disabled"
                  role="menuitem"
                >
                  <NavIcon name={item.icon} size={20} />
                  <span>{item.label}</span>
                  <small className="nav-soon">Soon</small>
                </button>
              ) : (
                <Link
                  key={item.label}
                  to={item.to}
                  role="menuitem"
                  className={`flyout-item ${location.pathname === item.to ? 'active' : ''}`}
                  onClick={() => {
                    setActiveFlyout(null);
                    setSidebarOpen(false);
                  }}
                >
                  <NavIcon name={item.icon} size={20} />
                  <span>{item.label}</span>
                </Link>
              )
            )}
          </div>
        )}

        <div className="sidebar-footer">
          {!collapsed && (
            <div className="sidebar-search" ref={searchWrapRef} style={{ padding: '0 0 0.45rem' }}>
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
                <div
                  className="search-dropdown card"
                  role="listbox"
                  aria-label="Search results"
                  style={{ bottom: '100%', top: 'auto', marginBottom: '0.35rem' }}
                >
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

          <NavLink
            to={user ? `/member/${user.username}` : '/login'}
            title="Profile"
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            {user?.avatar_url ? (
              <Avatar url={user.avatar_url} name={user.username} size={26} shape="square" />
            ) : user ? (
              <span className="sidebar-default-avatar" aria-hidden="true">
                <img src={`${import.meta.env.BASE_URL}pieces/cburnett/wP.svg`} alt="" />
              </span>
            ) : <NavIcon name="profile" size={18} />}
            {!collapsed && <span className="nav-label">{user ? user.username : 'Profile'}</span>}
          </NavLink>

          <div className="sidebar-footer-actions">
            <NavLink
              to="/friends"
              title="Friends"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => `nav-item nav-icon-only ${isActive ? 'active' : ''}`}
              aria-label="Friends"
            >
              <NavIcon name="friends" size={18} />
            </NavLink>
            {user && (
              <button type="button" className="nav-item nav-btn nav-icon-only" disabled title="Messages (coming soon)" aria-label="Messages (coming soon)">
                <NavIcon name="messages" size={18} />
              </button>
            )}
            {user && <NotificationBell compact={collapsed} />}
            <div ref={gearMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                className="nav-item nav-btn nav-icon-only"
                title="Settings & Menu"
                aria-label="Settings & Menu"
                aria-expanded={gearMenuOpen}
                onClick={() => setGearMenuOpen((v) => !v)}
              >
                <NavIcon name="settings" size={18} />
              </button>
              {gearMenuOpen && (
                <div
                  role="menu"
                  style={{
                    position: 'absolute',
                    bottom: collapsed ? 0 : '110%',
                    left: collapsed ? '110%' : 0,
                    minWidth: 210,
                    background: 'var(--bg-surface-2, #262421)',
                    border: '1px solid var(--border, #3c3a37)',
                    borderRadius: 'var(--radius, 8px)',
                    padding: '0.4rem',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
                    zIndex: 100,
                    display: 'grid',
                    gap: '0.2rem',
                  }}
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="nav-item nav-btn"
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                    onClick={() => {
                      setGearMenuOpen(false);
                      setSidebarOpen(false);
                      navigate('/settings');
                    }}
                  >
                    <NavIcon name="settings" size={16} />
                    <span>All Settings</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="nav-item nav-btn"
                    disabled
                    title="Coming soon"
                    style={{ width: '100%', justifyContent: 'flex-start', opacity: 0.6 }}
                  >
                    <span>Customize Sidebar (Soon)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="nav-item nav-btn"
                    disabled
                    title="Coming soon"
                    style={{ width: '100%', justifyContent: 'flex-start', opacity: 0.6 }}
                  >
                    <span>Light UI (Soon)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="nav-item nav-btn"
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                    onClick={() => {
                      setCollapsed((v) => !v);
                      setGearMenuOpen(false);
                    }}
                  >
                    <span>{collapsed ? 'Expand' : 'Collapse'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="nav-item nav-btn"
                    disabled
                    title="Coming soon"
                    style={{ width: '100%', justifyContent: 'flex-start', opacity: 0.6 }}
                  >
                    <span>Help &amp; Support (Soon)</span>
                  </button>
                  {user ? (
                    <button
                      type="button"
                      role="menuitem"
                      className="nav-item nav-btn"
                      style={{ width: '100%', justifyContent: 'flex-start' }}
                      onClick={() => {
                        setGearMenuOpen(false);
                        handleLogout();
                      }}
                    >
                      <NavIcon name="logout" size={16} />
                      <span>Log Out</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      className="nav-item nav-btn"
                      style={{ width: '100%', justifyContent: 'flex-start' }}
                      onClick={() => {
                        setGearMenuOpen(false);
                        navigate('/register');
                      }}
                    >
                      <NavIcon name="profile" size={16} />
                      <span>Sign up</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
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
