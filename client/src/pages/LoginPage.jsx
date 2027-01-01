import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import '../styles/authAnimations.css';

const SUCCESS_REDIRECT_MS = 1150;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/home';
  const redirectTimerRef = useRef(null);

  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successUser, setSuccessUser] = useState(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!usernameOrEmail.trim() || !password) {
      setError('Please enter your username or email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await login({
        usernameOrEmail: usernameOrEmail.trim(),
        password,
        rememberMe,
      });
      const displayName =
        data?.user?.display_name || data?.user?.username || usernameOrEmail.trim();
      setSuccessUser({ displayName });

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const delay = prefersReducedMotion ? 200 : SUCCESS_REDIRECT_MS;

      redirectTimerRef.current = setTimeout(() => {
        navigate(from, { replace: true });
      }, delay);
    } catch (err) {
      setError(err.message || 'Login failed.');
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      {successUser && <div className="auth-success-backdrop" aria-hidden="true" />}

      <div className={`card auth-card${successUser ? ' auth-card-success' : ''}`}>
        <div className="brand" style={{ paddingLeft: 0 }}>
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>ChessDB</span>
        </div>

        {successUser ? (
          <div className="auth-success-panel" role="status" aria-live="polite">
            <div className="auth-success-emblem" aria-hidden="true">
              <span className="auth-pulse-ring" />
              <span className="auth-pulse-ring delay" />
              <div className="auth-check-circle">
                <svg className="auth-check-svg" viewBox="0 0 36 36">
                  <path className="auth-check-path" d="M9 18.5l6.2 6.2L27 12" />
                </svg>
              </div>
            </div>
            <h2 className="auth-success-title">Login successful</h2>
            <p className="auth-success-subtitle">
              Welcome back, <strong>{successUser.displayName}</strong>
            </p>
            <div className="auth-success-progress" aria-hidden="true">
              <div className="auth-success-progress-bar" />
            </div>
          </div>
        ) : (
          <>
            <h1 style={{ marginTop: 0 }}>Log in</h1>

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label htmlFor="login-identifier">Username or Email</label>
                <input
                  id="login-identifier"
                  type="text"
                  autoComplete="username"
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <div className="auth-row-between">
                  <label htmlFor="login-password" style={{ margin: 0 }}>Password</label>
                  <Link to="/forgot-password" className="auth-subtle-link">
                    Forgot password?
                  </Link>
                </div>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{ padding: '0.45rem 0.65rem' }}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  id="login-remember"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <label htmlFor="login-remember" style={{ margin: 0 }}>
                  Remember me (30 days)
                </label>
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={submitting}
              >
                {submitting ? 'Logging in...' : 'Log in'}
              </button>

              {error && (
                <div className="alert alert-error" role="alert" style={{ marginTop: '0.75rem' }}>
                  {error}
                </div>
              )}
            </form>

            <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>
              New to ChessDB? <Link to="/register">Create an account</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
