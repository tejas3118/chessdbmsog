import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function Layout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Home', to: '/home', enabled: true },
    { label: 'Play', to: '/play', enabled: true },
    { label: 'Archive', to: '/games/archive', enabled: true },
    { label: 'Leaderboard', to: '/leaderboard', enabled: true },
    { label: 'Puzzles', to: '/puzzles', enabled: false },
    { label: 'Community', to: '/community', enabled: false },
    { label: 'Profile', to: user ? `/member/${user.username}` : '/login', enabled: true },
    { label: 'Settings', to: '/settings', enabled: true },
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
          <Outlet />
        </main>
      </div>
    </div>
  );
}
