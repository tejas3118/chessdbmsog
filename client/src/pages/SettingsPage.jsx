import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { playChessSound } from '../utils/chessSounds.js';

export function SettingsPage() {
  const { user, preferences, refreshMe, logoutAll } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('profile');
  const [notice, setNotice] = useState({ type: '', text: '' });

  // Profile form
  const [displayName, setDisplayName] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [bio, setBio] = useState('');

  // Board preferences form
  const [boardTheme, setBoardTheme] = useState('green');
  const [pieceSet, setPieceSet] = useState('neo');
  const [coordinates, setCoordinates] = useState('inside');
  const [showLegalMoves, setShowLegalMoves] = useState(true);
  const [highlightLastMove, setHighlightLastMove] = useState(true);
  const [playSounds, setPlaySounds] = useState(true);
  const [soundVolume, setSoundVolume] = useState(80);
  const [allowPremoves, setAllowPremoves] = useState(false);
  const [autoQueen, setAutoQueen] = useState(true);

  // Account forms
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [closePassword, setClosePassword] = useState('');

  useEffect(() => {
    if (user) {
      setDisplayName(user.display_name || '');
      setCountryCode(user.country_code || '');
      setBio(user.bio || '');
      setNewEmail(user.email || '');
    }
    if (preferences) {
      setBoardTheme(preferences.board_theme || 'green');
      setPieceSet(preferences.piece_set || 'neo');
      setCoordinates(preferences.coordinates || 'inside');
      setShowLegalMoves(Boolean(preferences.show_legal_moves));
      setHighlightLastMove(Boolean(preferences.highlight_last_move));
      setPlaySounds(preferences.play_sounds !== undefined ? Boolean(preferences.play_sounds) : true);
      setSoundVolume(preferences.sound_volume ?? 80);
      setAllowPremoves(Boolean(preferences.allow_premoves));
      setAutoQueen(preferences.auto_queen !== undefined ? Boolean(preferences.auto_queen) : true);
    }
  }, [user, preferences]);

  const showSuccess = (text) => setNotice({ type: 'success', text });
  const showError = (err) =>
    setNotice({ type: 'error', text: err.message || 'Action failed.' });

  const saveProfile = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me', {
        method: 'PATCH',
        body: JSON.stringify({
          display_name: displayName.trim(),
          country_code: countryCode.trim() ? countryCode.trim().toUpperCase() : null,
          bio: bio.trim() || null,
        }),
      });
      await refreshMe();
      showSuccess('Profile updated.');
    } catch (err) {
      showError(err);
    }
  };

  const savePreferences = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify({
          board_theme: boardTheme,
          piece_set: pieceSet,
          coordinates,
          show_legal_moves: showLegalMoves,
          highlight_last_move: highlightLastMove,
          play_sounds: playSounds,
          sound_volume: Number(soundVolume),
          allow_premoves: allowPremoves,
          auto_queen: autoQueen,
        }),
      });
      await refreshMe();
      showSuccess('Saved');
    } catch (err) {
      showError(err);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      showSuccess('Password updated and other sessions revoked.');
    } catch (err) {
      showError(err);
    }
  };

  const changeEmail = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me/email', {
        method: 'PATCH',
        body: JSON.stringify({ newEmail: newEmail.trim(), password: emailPassword }),
      });
      setEmailPassword('');
      await refreshMe();
      showSuccess('Email updated.');
    } catch (err) {
      showError(err);
    }
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    navigate('/login');
  };

  const handleCloseAccount = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me', {
        method: 'DELETE',
        body: JSON.stringify({ password: closePassword }),
      });
      await refreshMe();
      navigate('/login');
    } catch (err) {
      showError(err);
    }
  };

  return (
    <div className="grid" style={{ gap: '1rem' }}>
      <h1 style={{ margin: 0 }}>Settings</h1>

      <div className="tabs" role="tablist" aria-label="Settings sections">
        {[
          { id: 'profile', label: 'Profile' },
          { id: 'board', label: 'Board' },
          { id: 'account', label: 'Account' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => {
              setTab(t.id);
              setNotice({ type: '', text: '' });
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice.text && (
        <div
          className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}
          role="alert"
        >
          {notice.text}
        </div>
      )}

      {tab === 'profile' && (
        <form className="card" onSubmit={saveProfile}>
          <div className="form-group">
            <label htmlFor="prof-display">Display Name</label>
            <input
              id="prof-display"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="prof-country">Country Code (2 letters)</label>
            <input
              id="prof-country"
              maxLength={2}
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              placeholder="US"
            />
          </div>
          <div className="form-group">
            <label htmlFor="prof-bio">Bio</label>
            <textarea
              id="prof-bio"
              rows={3}
              maxLength={500}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary">
            Save Profile
          </button>
        </form>
      )}

      {tab === 'board' && (
        <form className="card grid grid-2" onSubmit={savePreferences}>
          <div>
            <div className="form-group">
              <label htmlFor="pref-theme">Board Theme</label>
              <select
                id="pref-theme"
                value={boardTheme}
                onChange={(e) => setBoardTheme(e.target.value)}
              >
                <option value="green">Tournament Green</option>
                <option value="wood">Classic Wood</option>
                <option value="blue">Slate Blue</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="pref-pieces">Piece Set</label>
              <select
                id="pref-pieces"
                value={pieceSet}
                onChange={(e) => setPieceSet(e.target.value)}
              >
                <option value="neo">Neo</option>
                <option value="classic">Classic</option>
                <option value="merida">Merida</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="pref-coords">Coordinates</label>
              <select
                id="pref-coords"
                value={coordinates}
                onChange={(e) => setCoordinates(e.target.value)}
              >
                <option value="none">None</option>
                <option value="inside">Inside</option>
                <option value="outside">Outside</option>
              </select>
            </div>
            <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <input
                id="pref-legal"
                type="checkbox"
                checked={showLegalMoves}
                onChange={(e) => setShowLegalMoves(e.target.checked)}
              />
              <label htmlFor="pref-legal" style={{ margin: 0 }}>
                Show legal move indicators
              </label>
            </div>
            <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <input
                id="pref-highlight"
                type="checkbox"
                checked={highlightLastMove}
                onChange={(e) => setHighlightLastMove(e.target.checked)}
              />
              <label htmlFor="pref-highlight" style={{ margin: 0 }}>
                Highlight last move
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.6rem 0', borderTop: '1px solid var(--border)' }}>
              <div>
                <label htmlFor="pref-sound" style={{ fontWeight: 600, display: 'block' }}>Sound</label>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Play move, capture, and check sounds</span>
              </div>
              <input
                id="pref-sound"
                type="checkbox"
                checked={playSounds}
                onChange={(e) => setPlaySounds(e.target.checked)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.6rem 0', borderTop: '1px solid var(--border)' }}>
              <div>
                <label htmlFor="pref-volume" style={{ fontWeight: 600, display: 'block' }}>Volume ({soundVolume}%)</label>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Adjust sound effect volume</span>
              </div>
              <input
                id="pref-volume"
                type="range"
                min={0}
                max={100}
                value={soundVolume}
                disabled={!playSounds}
                onChange={(e) => setSoundVolume(Number(e.target.value))}
                onMouseUp={() => playChessSound('move', playSounds, soundVolume)}
                onTouchEnd={() => playChessSound('move', playSounds, soundVolume)}
                onKeyUp={() => playChessSound('move', playSounds, soundVolume)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.6rem 0', borderTop: '1px solid var(--border)' }}>
              <div>
                <label htmlFor="pref-premove" style={{ fontWeight: 600, display: 'block' }}>Premoves</label>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Queue one move during opponent&apos;s turn</span>
              </div>
              <input
                id="pref-premove"
                type="checkbox"
                checked={allowPremoves}
                onChange={(e) => setAllowPremoves(e.target.checked)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.6rem 0', borderTop: '1px solid var(--border)' }}>
              <div>
                <label htmlFor="pref-autoqueen" style={{ fontWeight: 600, display: 'block' }}>Auto-Queen</label>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Promote pawns to Queen automatically</span>
              </div>
              <input
                id="pref-autoqueen"
                type="checkbox"
                checked={autoQueen}
                onChange={(e) => setAutoQueen(e.target.checked)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Save Board Preferences
            </button>
          </div>

          <div>
            <p style={{ marginTop: 0, color: 'var(--text-secondary)' }}>
              Preview ({boardTheme} · {pieceSet} · coords: {coordinates})
            </p>
            <div
              className={`board-preview theme-${boardTheme}`}
              aria-label="Board theme preview"
            >
              {Array.from({ length: 16 }, (_, idx) => {
                const row = Math.floor(idx / 4);
                const col = idx % 4;
                const isLight = (row + col) % 2 === 0;
                return (
                  <div
                    key={idx}
                    className={isLight ? 'sq-light' : 'sq-dark'}
                  />
                );
              })}
            </div>
          </div>
        </form>
      )}

      {tab === 'account' && (
        <div className="grid" style={{ gap: '1rem' }}>
          <form className="card" onSubmit={changePassword}>
            <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Change Password</h2>
            <div className="form-group">
              <label htmlFor="pw-current">Current Password</label>
              <input
                id="pw-current"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="pw-new">New Password</label>
              <input
                id="pw-new"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Update Password
            </button>
          </form>

          <form className="card" onSubmit={changeEmail}>
            <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Change Email</h2>
            <div className="form-group">
              <label htmlFor="em-new">New Email</label>
              <input
                id="em-new"
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="em-pw">Confirm Password</label>
              <input
                id="em-pw"
                type="password"
                value={emailPassword}
                onChange={(e) => setEmailPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Update Email
            </button>
          </form>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.05rem' }}>Sessions</h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              Revoke all active sessions across all browsers and devices.
            </p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleLogoutAll}
            >
              Log out on all devices
            </button>
          </div>

          <form className="card" onSubmit={handleCloseAccount}>
            <h2 style={{ marginTop: 0, fontSize: '1.05rem', color: 'var(--danger)' }}>
              Close Account
            </h2>
            <p style={{ color: 'var(--text-secondary)' }}>
              Soft-closes your account and revokes all active sessions.
            </p>
            <div className="form-group">
              <label htmlFor="close-pw">Confirm Password</label>
              <input
                id="close-pw"
                type="password"
                value={closePassword}
                onChange={(e) => setClosePassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-danger">
              Close Account
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
