import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function validateRegister({ username, email, password }) {
  const errors = {};
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    errors.username = '3–20 characters; letters, numbers, and underscores only.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    errors.password = 'At least 8 characters with at least one letter and one number.';
  }
  return errors;
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [skillLevel, setSkillLevel] = useState('intermediate');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    const errs = validateRegister({
      username: username.trim(),
      email: email.trim(),
      password,
    });
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        username: username.trim(),
        email: email.trim(),
        password,
        skill_level: skillLevel,
      });
      navigate('/home', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="card auth-card">
        <div className="brand" style={{ paddingLeft: 0 }}>
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>ChessDB</span>
        </div>
        <h1 style={{ marginTop: 0 }}>Create Account</h1>

        {serverError && (
          <div className="alert alert-error" role="alert">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="reg-username">Username</label>
            <input
              id="reg-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-describedby="reg-username-err"
              required
            />
            {fieldErrors.username && (
              <span id="reg-username-err" className="field-error">
                {fieldErrors.username}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="reg-email">Email</label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby="reg-email-err"
              required
            />
            {fieldErrors.email && (
              <span id="reg-email-err" className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="reg-password">Password</label>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby="reg-password-err reg-password-hint"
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
            {(() => {
              const hasLen = password.length >= 8;
              const hasLetter = /[A-Za-z]/.test(password);
              const hasNum = /[0-9]/.test(password);
              const hasExtra = password.length >= 12 && /[^A-Za-z0-9]/.test(password);
              let label = 'Weak';
              let color = '#ef4444';
              let pct = 33;
              if (hasLen && hasLetter && hasNum) {
                if (hasExtra) {
                  label = 'Strong';
                  color = '#22c55e';
                  pct = 100;
                } else {
                  label = 'Medium';
                  color = '#eab308';
                  pct = 66;
                }
              }
              return password ? (
                <div style={{ marginTop: '0.35rem' }}>
                  <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-surface-2)', overflow: 'hidden' }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: color, transition: 'width 0.2s' }} />
                  </div>
                  <span style={{ fontSize: '0.78rem', color }}>{label}</span>
                </div>
              ) : null;
            })()}
            <span id="reg-password-hint" style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              At least 8 characters with at least one letter and one number.
            </span>
            {fieldErrors.password && (
              <span id="reg-password-err" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="reg-skill">Starting Skill Level</label>
            <select
              id="reg-skill"
              value={skillLevel}
              onChange={(e) => setSkillLevel(e.target.value)}
            >
              <option value="beginner">Beginner (800)</option>
              <option value="intermediate">Intermediate (1200)</option>
              <option value="advanced">Advanced (1600)</option>
            </select>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={submitting}
          >
            {submitting ? 'Creating account...' : 'Sign up'}
          </button>
        </form>

        <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </div>
    </div>
  );
}
