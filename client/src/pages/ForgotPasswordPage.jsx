import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import '../styles/authAnimations.css';

const OTP_LENGTH = 6;
const RESEND_COOLDOWN_SECONDS = 30;

function getPasswordStrength(password) {
  const hasLen = password.length >= 8;
  const hasLetter = /[A-Za-z]/.test(password);
  const hasNum = /[0-9]/.test(password);
  const hasExtra = password.length >= 12 && /[^A-Za-z0-9]/.test(password);
  if (hasLen && hasLetter && hasNum) {
    if (hasExtra) return { label: 'Strong', color: '#22c55e', pct: 100 };
    return { label: 'Medium', color: '#eab308', pct: 66 };
  }
  return { label: 'Weak', color: '#ef4444', pct: 33 };
}

function StepIndicator({ currentStep }) {
  const steps = [
    { id: 1, label: 'Email' },
    { id: 2, label: 'Verify' },
    { id: 3, label: 'Password' },
  ];
  return (
    <div className="otp-steps" aria-label="Reset progress">
      {steps.map((s) => {
        const cls =
          currentStep === s.id
            ? 'otp-step active'
            : currentStep > s.id
              ? 'otp-step done'
              : 'otp-step';
        return (
          <div key={s.id} className={cls}>
            <span className="otp-step-dot">{currentStep > s.id ? '✓' : s.id}</span>
            <span>{s.label}</span>
          </div>
        );
      })}
    </div>
  );
}

export function ForgotPasswordPage() {
  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: new password, 4: done
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState(Array(OTP_LENGTH).fill(''));
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const inputRefs = useRef([]);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  useEffect(() => {
    if (step === 2) {
      inputRefs.current[0]?.focus();
    }
  }, [step]);

  const sendOtp = async (targetEmail) => {
    const data = await apiFetch('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email: targetEmail }),
    });
    setInfo(
      data?.message ||
        'If an account with that email exists, a 6-digit verification code has been sent.'
    );
    setCooldown(RESEND_COOLDOWN_SECONDS);
  };

  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    setSubmitting(true);
    try {
      await sendOtp(trimmed);
      setEmail(trimmed);
      setDigits(Array(OTP_LENGTH).fill(''));
      setStep(2);
    } catch (err) {
      setError(err.message || 'Could not send verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      await sendOtp(email);
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } catch (err) {
      setError(err.message || 'Could not resend verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDigitChange = (index, value) => {
    const cleaned = value.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }
    const next = [...digits];
    if (cleaned.length > 1) {
      for (let i = 0; i < OTP_LENGTH - index && i < cleaned.length; i += 1) {
        next[index + i] = cleaned[i];
      }
      setDigits(next);
      const focusIdx = Math.min(index + cleaned.length, OTP_LENGTH - 1);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    next[index] = cleaned;
    setDigits(next);
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleDigitKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!text) return;
    e.preventDefault();
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < text.length; i += 1) {
      next[i] = text[i];
    }
    setDigits(next);
    const focusIdx = Math.min(text.length, OTP_LENGTH - 1);
    inputRefs.current[focusIdx]?.focus();
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    const otp = digits.join('');
    if (otp.length !== OTP_LENGTH) {
      setError('Please enter all 6 digits of the verification code.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiFetch('/api/auth/verify-reset-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otp }),
      });
      setResetToken(data.resetToken);
      setInfo('');
      setStep(3);
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword)
    ) {
      setError('Password must be at least 8 characters with at least one letter and one number.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await apiFetch('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, resetToken, newPassword }),
      });
      setStep(4);
    } catch (err) {
      setError(err.message || 'Could not reset password. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const strength = getPasswordStrength(newPassword);

  return (
    <div className="auth-page">
      <div className={`card auth-card${step === 4 ? ' auth-card-success' : ''}`}>
        <div className="brand" style={{ paddingLeft: 0 }}>
          <span className="brand-mark" aria-hidden="true">C</span>
          <span>ChessDB</span>
        </div>

        {step < 4 && (
          <>
            <h1 style={{ marginTop: 0, marginBottom: '0.5rem' }}>Reset password</h1>
            <StepIndicator currentStep={step} />
          </>
        )}

        {step === 1 && (
          <form onSubmit={handleRequestOtp} noValidate>
            <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Enter your account email and we will send a 6-digit OTP code to verify your password change.
            </p>
            <div className="form-group">
              <label htmlFor="forgot-email">Email</label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? 'Sending code...' : 'Send verification code'}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleVerifyOtp} noValidate>
            {info && (
              <div className="alert alert-success" role="status">
                {info}
              </div>
            )}
            <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Enter the 6-digit code sent to <strong style={{ color: 'var(--text-primary)' }}>{email}</strong>.
            </p>

            <div className="form-group">
              <label htmlFor="otp-0">Verification code</label>
              <div className="otp-grid" onPaste={handleOtpPaste}>
                {digits.map((digit, i) => (
                  <input
                    key={i}
                    id={`otp-${i}`}
                    ref={(el) => {
                      inputRefs.current[i] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={i === 0 ? 'one-time-code' : 'off'}
                    maxLength={OTP_LENGTH}
                    className="otp-digit"
                    aria-label={`Digit ${i + 1}`}
                    value={digit}
                    onChange={(e) => handleDigitChange(i, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(i, e)}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? 'Verifying...' : 'Verify code'}
            </button>

            <div className="otp-resend-row">
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setError('');
                  setInfo('');
                  setStep(1);
                }}
              >
                Change email
              </button>
              <button
                type="button"
                className="btn-link"
                onClick={handleResend}
                disabled={cooldown > 0 || submitting}
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleResetPassword} noValidate>
            <div className="alert alert-success" role="status">
              Email verified. Choose a new password below.
            </div>

            <div className="form-group">
              <label htmlFor="reset-password">New Password</label>
              <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <input
                  id="reset-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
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
              {newPassword && (
                <div style={{ marginTop: '0.35rem' }}>
                  <div style={{ height: 6, borderRadius: 3, background: 'var(--bg-surface-2)', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${strength.pct}%`,
                        height: '100%',
                        background: strength.color,
                        transition: 'width 0.2s',
                      }}
                    />
                  </div>
                  <span style={{ fontSize: '0.78rem', color: strength.color }}>
                    {strength.label}
                  </span>
                </div>
              )}
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                At least 8 characters with at least one letter and one number.
              </span>
            </div>

            <div className="form-group">
              <label htmlFor="reset-confirm-password">Confirm New Password</label>
              <input
                id="reset-confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={submitting}
            >
              {submitting ? 'Updating password...' : 'Update password'}
            </button>
          </form>
        )}

        {step === 4 && (
          <div className="auth-success-panel" role="status" aria-live="polite">
            <div className="auth-success-emblem" aria-hidden="true">
              <span className="auth-pulse-ring" />
              <div className="auth-check-circle">
                <svg className="auth-check-svg" viewBox="0 0 36 36">
                  <path className="auth-check-path" d="M9 18.5l6.2 6.2L27 12" />
                </svg>
              </div>
            </div>
            <h2 className="auth-success-title">Password updated</h2>
            <p className="auth-success-subtitle">
              All other sessions were signed out. You can now log in with your new password.
            </p>
            <Link
              to="/login"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '1.25rem' }}
            >
              Back to Log in
            </Link>
          </div>
        )}

        {error && step < 4 && (
          <div className="alert alert-error" role="alert" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
            {error}
          </div>
        )}

        {step < 4 && (
          <p style={{ marginTop: '1rem', marginBottom: 0, color: 'var(--text-secondary)' }}>
            Remembered your password? <Link to="/login">Log in</Link>
          </p>
        )}
      </div>
    </div>
  );
}
