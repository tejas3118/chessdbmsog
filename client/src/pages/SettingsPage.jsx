import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiFetch } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { CoachAvatar } from '../components/CoachAvatar.jsx';
import { GameBoard } from '../components/chess/GameBoard.jsx';
import { BOARD_THEMES, LEGACY_BOARD_KEYS } from '../chess/boardThemes.js';
import { PIECE_SETS, PIECE_CREDITS, pieceImageUrl, resolvePieceSet } from '../chess/pieceSets.jsx';
import { playChessSound, SOUND_EVENTS, SOUND_THEMES } from '../utils/chessSounds.js';
import { speakCoachLine, stopCoachSpeech } from '../utils/coachSpeech.js';
import './SettingsSidebar.css';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

const SETTINGS_SECTIONS = [
  { key: 'board', label: 'Board & Pieces' },
  { key: 'gameplay', label: 'Gameplay' },
  { key: 'profile', label: 'Profile' },
  { key: 'interface', label: 'Interface' },
  { key: 'social', label: 'Social' },
  { key: 'coach', label: 'Coach' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'account', label: 'Account' },
  { key: 'membership', label: 'Membership' },
  { key: 'accessibility', label: 'Accessibility' },
];

const SIDEBAR_ICONS = {
  board: <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></>,
  gameplay: <><path d="M6 20h13M8 17h9l-1-5 4-5-7-4-5 5 4 1-4 5z"/><path d="M14 7h.01"/></>,
  profile: <><circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/></>,
  interface: <><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></>,
  social: <><circle cx="9" cy="8" r="3"/><path d="M2 20c0-5 3-8 7-8s7 3 7 8m0-15a3 3 0 0 1 0 6m2 3c3 1 4 3 4 6"/></>,
  coach: <><path d="m2 9 10-5 10 5-10 5zM6 11v5c4 4 8 4 12 0v-5m4-2v7"/></>,
  notifications: <><path d="M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM9 20a3 3 0 0 0 6 0"/></>,
  account: <><circle cx="12" cy="6" r="3"/><path d="M9 10h6l-1 6 4 3v2H6v-2l4-3z"/></>,
  membership: <><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h5"/></>,
  accessibility: <><circle cx="12" cy="5" r="2.5"/><path d="m3 10 9 2 9-2m-9 2v4m0 0-5 6m5-6 5 6"/></>,
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
};

function SidebarIcon({ name }) {
  return <svg className="settings-sidebar-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{SIDEBAR_ICONS[name]}</svg>;
}

const REWARD_BOARDS = [
  { key: 'reward_1', label: 'Tournament Wood', light: '#d8b88a', dark: '#8d5b34' },
  { key: 'reward_2', label: 'Seafoam', light: '#d4e8e0', dark: '#5b8a7a' },
  { key: 'reward_3', label: 'Gold', light: '#f4e3a1', dark: '#b58d2d' },
  { key: 'reward_4', label: 'Coral', light: '#fbd8d4', dark: '#d4746b' },
  { key: 'reward_5', label: 'Emerald', light: '#d6ecd2', dark: '#5b8c52' },
  { key: 'reward_6', label: 'Slate', light: '#c4cad0', dark: '#6a727a' },
  { key: 'reward_7', label: 'Ash', light: '#d2d0cc', dark: '#7b7874' },
  { key: 'reward_8', label: 'Forest', light: '#c9d8c5', dark: '#4f6e49' },
  { key: 'reward_9', label: 'Walnut', light: '#cbb79f', dark: '#7a5c43' },
  { key: 'reward_10', label: 'Bronze', light: '#d7c3ae', dark: '#8c6b4f' },
];

const STANDARD_BOARD_KEYS = ['green', 'wood', 'tan', 'ice_blue', 'dark', 'blue', 'pink', 'purple'];

function SwatchTile({ light, dark, texture, selected, locked, label, onClick }) {
  return (
    <button
      type="button"
      title={locked ? `${label} — Coming soon` : label}
      aria-label={label}
      aria-pressed={onClick ? Boolean(selected) : undefined}
      onClick={locked ? undefined : onClick}
      style={{
        position: 'relative',
        width: 48,
        height: 48,
        padding: 0,
        borderRadius: 6,
        overflow: 'hidden',
        border: selected ? '2px solid #81b64c' : '2px solid transparent',
        cursor: locked ? 'not-allowed' : 'pointer',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gridTemplateRows: '1fr 1fr',
        opacity: locked ? 0.72 : 1,
      }}
    >
      <span style={{ backgroundColor: light, backgroundImage: texture }} />
      <span style={{ backgroundColor: dark, backgroundImage: texture }} />
      <span style={{ backgroundColor: dark, backgroundImage: texture }} />
      <span style={{ backgroundColor: light, backgroundImage: texture }} />
      {locked && (
        <span
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(0,0,0,0.3)',
            color: '#fff',
            fontSize: '0.95rem',
          }}
        >
          🔒
        </span>
      )}
      {selected && !locked && (
        <span
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span
            style={{
              width: 20,
              height: 20,
              borderRadius: '50%',
              background: '#81b64c',
              color: '#fff',
              fontSize: '0.75rem',
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            ✓
          </span>
        </span>
      )}
    </button>
  );
}

export function SettingsPage() {
  const { user, preferences, refreshMe, logoutAll } = useAuth();
  const navigate = useNavigate();

  const [section, setSection] = useState('board');
  const [searchQ, setSearchQ] = useState('');
  const [boardTab, setBoardTab] = useState('boards'); // boards | pieces | sounds
  const [boardFilter, setBoardFilter] = useState('all');
  const [pieceFilter, setPieceFilter] = useState('all');
  const [notice, setNotice] = useState({ type: '', text: '' });

  // Profile
  const [displayName, setDisplayName] = useState('');
  const [countryCode, setCountryCode] = useState('');
  const [bio, setBio] = useState('');

  // Board & Gameplay preferences
  const [boardTheme, setBoardTheme] = useState('green');
  const [pieceSet, setPieceSet] = useState('neo');
  const [coordinates, setCoordinates] = useState('inside');
  const [showLegalMoves, setShowLegalMoves] = useState(true);
  const [highlightLastMove, setHighlightLastMove] = useState(true);
  const [playSounds, setPlaySounds] = useState(true);
  const [soundVolume, setSoundVolume] = useState(80);
  const [soundTheme, setSoundTheme] = useState('default');
  const [soundFilter, setSoundFilter] = useState('all');
  const [allowPremoves, setAllowPremoves] = useState(false);
  const [autoQueen, setAutoQueen] = useState(true);

  // Account
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [closePassword, setClosePassword] = useState('');

  // Coach
  const [coaches, setCoaches] = useState([]);
  const [coachId, setCoachId] = useState(1);
  const [coachVoice, setCoachVoice] = useState(true);
  const [coachAutosave, setCoachAutosave] = useState(true);

  useEffect(() => {
    apiFetch('/api/users/coaches')
      .then((d) => setCoaches(d.coaches || []))
      .catch(() => {});
  }, []);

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
      setSoundTheme(preferences.sound_theme || 'default');
      setAllowPremoves(Boolean(preferences.allow_premoves));
      setAutoQueen(preferences.auto_queen !== undefined ? Boolean(preferences.auto_queen) : true);
      setCoachId(preferences.coach_id ?? 1);
      setCoachVoice(preferences.coach_voice !== undefined ? Boolean(preferences.coach_voice) : true);
      setCoachAutosave(preferences.coach_autosave !== undefined ? Boolean(preferences.coach_autosave) : true);
    }
  }, [user, preferences]);

  const savedBoardTheme = preferences?.board_theme || 'green';
  const savedPieceSet = preferences?.piece_set || 'neo';
  const savedCoords = preferences?.coordinates || 'inside';
  const savedPlaySounds = preferences?.play_sounds !== undefined ? Boolean(preferences.play_sounds) : true;
  const savedSoundVolume = preferences?.sound_volume ?? 80;
  const savedSoundTheme = preferences?.sound_theme || 'default';

  const boardDirty =
    boardTheme !== savedBoardTheme ||
    pieceSet !== savedPieceSet ||
    coordinates !== savedCoords ||
    playSounds !== savedPlaySounds ||
    soundVolume !== savedSoundVolume ||
    soundTheme !== savedSoundTheme;

  const showSuccess = (text) => setNotice({ type: 'success', text });
  const showError = (err) =>
    setNotice({ type: 'error', text: err.message || 'Action failed.' });

  const filteredSections = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return SETTINGS_SECTIONS;
    return SETTINGS_SECTIONS.filter((s) => s.label.toLowerCase().includes(q));
  }, [searchQ]);

  const handleCancelBoard = () => {
    setBoardTheme(savedBoardTheme);
    setPieceSet(savedPieceSet);
    setCoordinates(savedCoords);
    setPlaySounds(savedPlaySounds);
    setSoundVolume(savedSoundVolume);
    setSoundTheme(savedSoundTheme);
    setNotice({ type: '', text: '' });
  };

  const savePreferences = async (e) => {
    if (e) e.preventDefault();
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
          sound_theme: soundTheme,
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

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      showSuccess('Password updated. Other sessions revoked.');
    } catch (err) {
      showError(err);
    }
  };

  const handleChangeEmail = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me/email', {
        method: 'PATCH',
        body: JSON.stringify({ newEmail, password: emailPassword }),
      });
      setEmailPassword('');
      await refreshMe();
      showSuccess('Email updated.');
    } catch (err) {
      showError(err);
    }
  };

  const handleCloseAccount = async (e) => {
    e.preventDefault();
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me', {
        method: 'DELETE',
        body: JSON.stringify({ password: closePassword }),
      });
      navigate('/login', { replace: true });
    } catch (err) {
      showError(err);
    }
  };

  const speakCoach = (coach, enabled) => {
    if (!enabled || !coach) {
      stopCoachSpeech();
      return;
    }
    speakCoachLine({
      text: coach.intro_quote,
      voiceId: coach.voice_id || 'af_heart',
      pitch: coach.voice_pitch ?? 1,
      rate: coach.voice_rate ?? 1,
      maxMs: 4000,
    });
  };

  const updateCoachPref = async (patch, speakFor = null) => {
    setNotice({ type: '', text: '' });
    try {
      await apiFetch('/api/users/me/preferences', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      await refreshMe();
      if (speakFor) speakCoach(speakFor, patch.coach_voice ?? coachVoice);
      showSuccess('Saved');
    } catch (err) {
      showError(err);
    }
  };

  const selectedCoach = coaches.find((c) => c.id === Number(coachId)) || coaches[0] || null;

  const previewPrefs = {
    ...(preferences || {}),
    board_theme: boardTheme,
    piece_set: pieceSet,
    coordinates,
  };

  const currentBoardInfo = BOARD_THEMES[boardTheme] || BOARD_THEMES.green;
  const resolvedPieceSet = resolvePieceSet(pieceSet);
  const currentPieceInfo = PIECE_SETS.find((p) => p.key === resolvedPieceSet) || { label: 'Default' };

  return (
    <div style={{ maxWidth: 1080, margin: '0 auto', display: 'grid', gap: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <span style={{ fontSize: '1.5rem' }} aria-hidden="true">⚙</span>
        <h1 style={{ margin: 0 }}>Settings</h1>
      </div>

      {notice.text && (
        <div
          className={`alert ${notice.type === 'error' ? 'alert-error' : 'alert-success'}`}
          role="alert"
        >
          {notice.text}
        </div>
      )}

      <div
        className="card"
        style={{
          display: 'grid',
          gridTemplateColumns: '220px 1fr',
          gap: '1.5rem',
          padding: '1.25rem',
          alignItems: 'start',
        }}
      >
        <aside className="settings-sidebar" aria-label="Settings navigation">
          <div className="settings-sidebar-search">
          <SidebarIcon name="search" />
          <input
            type="search"
            placeholder="Search Settings"
            aria-label="Search Settings"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
          />
          </div>
          {filteredSections.map((s) => {
            const active = section === s.key;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setSection(s.key);
                  setNotice({ type: '', text: '' });
                }}
                className={`settings-sidebar-item${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
              >
                <SidebarIcon name={s.key} />
                <span>{s.label}</span>
              </button>
            );
          })}
        </aside>

        <section style={{ minWidth: 0 }}>
          {section === 'board' && (
            <div style={{ display: 'grid', gap: '1rem' }}>
              <div>
                <h2 style={{ margin: '0 0 0.25rem' }}>Board &amp; Pieces</h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  Customize the look and feel of your chess set.
                </p>
              </div>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
                gap: '1.25rem',
                alignItems: 'start',
              }}>
                <div style={{ display: 'grid', gap: '0.85rem', minWidth: 0 }}>
                  <div className="tabs" role="tablist" style={{ marginBottom: 0 }}>
                    {[
                      { key: 'boards', label: 'Boards' },
                      { key: 'pieces', label: 'Pieces' },
                      { key: 'sounds', label: 'Sounds' },
                    ].map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        role="tab"
                        id={`board-tab-${t.key}`}
                        aria-controls="board-settings-panel"
                        aria-selected={boardTab === t.key}
                        className={`tab-btn ${boardTab === t.key ? 'active' : ''}`}
                        onClick={() => setBoardTab(t.key)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>

                  <div key={boardTab} id="board-settings-panel" role="tabpanel" aria-labelledby={`board-tab-${boardTab}`} style={{
                    height: 'clamp(300px, 48vh, 460px)',
                    overflowY: 'auto',
                    minWidth: 0,
                    paddingRight: '0.35rem',
                  }}>
                  {boardTab === 'boards' && (
                    <div style={{ display: 'grid', gap: '0.85rem' }}>
                      <select
                        aria-label="Board filter"
                        value={boardFilter}
                        onChange={(e) => setBoardFilter(e.target.value)}
                      >
                        <option value="all">All Boards</option>
                        <option value="standard">Standard</option>
                        <option value="legacy">Legacy</option>
                      </select>

                      {boardFilter === 'all' && (
                        <div>
                          <div style={{ fontWeight: 600, marginBottom: '0.4rem', fontSize: '0.9rem' }}>Rewards</div>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                            {REWARD_BOARDS.map((rb) => (
                              <SwatchTile
                                key={rb.key}
                                light={rb.light}
                                dark={rb.dark}
                                label={rb.label}
                                locked
                              />
                            ))}
                          </div>
                        </div>
                      )}

                      {boardFilter !== 'legacy' && <div>
                        <div style={{ fontWeight: 600, marginBottom: '0.4rem', fontSize: '0.9rem' }}>Standard</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                          {STANDARD_BOARD_KEYS.map((key) => {
                            const theme = BOARD_THEMES[key];
                            return (
                              <SwatchTile
                                key={key}
                                light={theme.light}
                                dark={theme.dark}
                                texture={theme.texture}
                                label={theme.label}
                                selected={boardTheme === key}
                                onClick={() => setBoardTheme(key)}
                              />
                            );
                          })}
                        </div>
                      </div>}

                      {boardFilter !== 'standard' && <div>
                        <div style={{ fontWeight: 600, marginBottom: '0.4rem', fontSize: '0.9rem' }}>Legacy</div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                          {LEGACY_BOARD_KEYS.map((key) => {
                            const theme = BOARD_THEMES[key];
                            return (
                              <SwatchTile
                                key={key}
                                light={theme.light}
                                dark={theme.dark}
                                texture={theme.texture}
                                label={theme.label}
                                selected={boardTheme === key}
                                onClick={() => setBoardTheme(key)}
                              />
                            );
                          })}
                        </div>
                      </div>}
                    </div>
                  )}

                  {boardTab === 'pieces' && (
                    <div style={{ display: 'grid', gap: '0.75rem' }}>
                      <div>
                        <div style={{ display: 'grid', gap: '1rem' }}>
                          <select aria-label="Piece filter" value={pieceFilter} onChange={(e) => setPieceFilter(e.target.value)}>
                            <option value="all">All Pieces</option>
                            <option value="standard">Standard</option>
                            <option value="illustrated">Illustrated</option>
                          </select>
                          {[['standard', 'Standard'], ['illustrated', 'Illustrated']].map(([group, label]) => (
                            (pieceFilter === 'all' || pieceFilter === group) && (
                              <div key={group}>
                                <div style={{ fontWeight: 700, marginBottom: '0.6rem', fontSize: '1.1rem' }}>{label}</div>
                                <div role="group" aria-label={`${label} piece sets`} style={{
                                  display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(64px, 1fr))', gap: '0.5rem',
                                }}>
                                  {PIECE_SETS.filter((ps) => ps.group === group).map((ps) => (
                                    <button
                                      key={ps.key}
                                      type="button"
                                      title={ps.label}
                                      aria-label={ps.label}
                                      aria-pressed={resolvedPieceSet === ps.key}
                                      onClick={() => setPieceSet(ps.key)}
                                      style={{
                                        width: 64, height: 64, padding: 0, borderRadius: 6,
                                        display: 'grid', placeItems: 'center',
                                        background: 'var(--bg-surface-2)',
                                        border: resolvedPieceSet === ps.key ? '2px solid #81b64c' : '2px solid transparent',
                                        cursor: 'pointer',
                                      }}
                                    >
                                      <img src={pieceImageUrl(ps.key, 'wN')} alt="" width="58" height="58" draggable={false} />
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )
                          ))}
                        </div>
                        <details style={{ marginTop: '0.5rem', fontSize: '0.8rem' }}>
                          <summary>Artwork credits</summary>
                          <p>SVG artwork from <a href="https://github.com/lichess-org/lila/tree/master/public/piece">Lichess</a>, unchanged.</p>
                          <ul>
                            {PIECE_CREDITS.map((credit) => (
                              <li key={credit.author}>
                                {credit.sets.join(', ')} · {credit.author} · <a href={credit.url}>{credit.license}</a>
                              </li>
                            ))}
                          </ul>
                        </details>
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
                    </div>
                  )}

                  {boardTab === 'sounds' && (
                    <div style={{ display: 'grid', gap: '0.75rem' }}>
                      <div style={{ display: 'grid', gap: '0.75rem' }}>
                        <select aria-label="Sound filter" value={soundFilter} onChange={(e) => setSoundFilter(e.target.value)}>
                          <option value="all">All Sounds</option>
                          <option value="moves">Moves</option>
                          <option value="game">Game Events</option>
                        </select>
                        <select aria-label="Sound theme" value={soundTheme} onChange={(e) => setSoundTheme(e.target.value)}>
                          {SOUND_THEMES.map((theme) => <option key={theme.key} value={theme.key}>{theme.label}</option>)}
                        </select>
                        {SOUND_EVENTS.filter(({ key }) =>
                          soundFilter === 'all' || (soundFilter === 'game') === ['start', 'end'].includes(key)
                        ).map(({ key, label }) => (
                          <div key={key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
                            <span>{label}</span>
                            <button type="button" className="btn btn-secondary" aria-label={`Play ${label}`}
                              onClick={() => playChessSound(key, true, soundVolume, soundTheme)}>▶</button>
                          </div>
                        ))}
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <label htmlFor="pref-sound-bp" style={{ fontWeight: 600, display: 'block' }}>Sound</label>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Play move, capture, and check sounds</span>
                        </div>
                        <input
                          id="pref-sound-bp"
                          type="checkbox"
                          checked={playSounds}
                          onChange={(e) => setPlaySounds(e.target.checked)}
                        />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <label htmlFor="pref-volume-bp" style={{ fontWeight: 600, display: 'block' }}>Volume ({soundVolume}%)</label>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Adjust sound effect volume</span>
                        </div>
                        <input
                          id="pref-volume-bp"
                          type="range"
                          min={0}
                          max={100}
                          value={soundVolume}
                          disabled={!playSounds}
                          onChange={(e) => setSoundVolume(Number(e.target.value))}
                          onPointerUp={() => playChessSound('self', playSounds, soundVolume, soundTheme)}
                          onKeyUp={() => playChessSound('self', playSounds, soundVolume, soundTheme)}
                        />
                      </div>
                    </div>
                  )}
                  </div>

                </div>

                <div style={{ display: 'grid', gap: '0.65rem', width: '100%', maxWidth: 330 }}>
                  <div style={{ width: '100%', aspectRatio: '1' }}>
                    <GameBoard fen={START_FEN} readOnly preferences={previewPrefs} boardWidth={330} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 0.75rem', background: 'var(--bg-surface-2)', borderRadius: 'var(--radius)' }}>
                    <SwatchTile light={currentBoardInfo.light} dark={currentBoardInfo.dark} texture={currentBoardInfo.texture} label={currentBoardInfo.label} />
                    <strong>{currentBoardInfo.label}</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.5rem 0.75rem', background: 'var(--bg-surface-2)', borderRadius: 'var(--radius)' }}>
                    {resolvedPieceSet && <img src={pieceImageUrl(resolvedPieceSet, 'wN')} alt="" width="32" height="32" />}
                    <strong>{currentPieceInfo.label}</strong>
                  </div>
                </div>

                <div style={{
                  gridColumn: '1 / -1', position: 'sticky', bottom: 12, zIndex: 2,
                  display: 'flex', gap: '0.6rem', padding: '0.75rem 0',
                  background: 'var(--bg-surface)',
                }}>
                  <button type="button" className="btn btn-secondary" disabled={!boardDirty} onClick={handleCancelBoard}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-primary" disabled={!boardDirty} onClick={savePreferences}>
                    Save
                  </button>
                </div>
              </div>
            </div>
          )}

          {section === 'gameplay' && (
            <form onSubmit={savePreferences} style={{ display: 'grid', gap: '0.75rem' }}>
              <h2 style={{ margin: 0 }}>Gameplay</h2>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderTop: '1px solid var(--border)' }}>
                <div>
                  <label htmlFor="pref-legal" style={{ fontWeight: 600, display: 'block' }}>Show legal move indicators</label>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Highlight legal destination squares</span>
                </div>
                <input id="pref-legal" type="checkbox" checked={showLegalMoves} onChange={(e) => setShowLegalMoves(e.target.checked)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderTop: '1px solid var(--border)' }}>
                <div>
                  <label htmlFor="pref-highlight" style={{ fontWeight: 600, display: 'block' }}>Highlight last move</label>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Highlight the previous move squares</span>
                </div>
                <input id="pref-highlight" type="checkbox" checked={highlightLastMove} onChange={(e) => setHighlightLastMove(e.target.checked)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderTop: '1px solid var(--border)' }}>
                <div>
                  <label htmlFor="pref-premove" style={{ fontWeight: 600, display: 'block' }}>Premoves</label>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Queue one move during opponent&apos;s turn</span>
                </div>
                <input id="pref-premove" type="checkbox" checked={allowPremoves} onChange={(e) => setAllowPremoves(e.target.checked)} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderTop: '1px solid var(--border)' }}>
                <div>
                  <label htmlFor="pref-autoqueen" style={{ fontWeight: 600, display: 'block' }}>Auto-Queen</label>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Promote pawns to Queen automatically</span>
                </div>
                <input id="pref-autoqueen" type="checkbox" checked={autoQueen} onChange={(e) => setAutoQueen(e.target.checked)} />
              </div>
              <div>
                <button type="submit" className="btn btn-primary">Save</button>
              </div>
            </form>
          )}

          {section === 'profile' && (
            <form onSubmit={saveProfile} style={{ display: 'grid', gap: '0.75rem' }}>
              <h2 style={{ margin: 0 }}>Profile</h2>
              <div className="form-group">
                <label htmlFor="prof-display">Display Name</label>
                <input id="prof-display" value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={50} required />
              </div>
              <div className="form-group">
                <label htmlFor="prof-country">Country Code (2-letter, e.g. US, IN)</label>
                <input id="prof-country" value={countryCode} onChange={(e) => setCountryCode(e.target.value)} maxLength={2} />
              </div>
              <div className="form-group">
                <label htmlFor="prof-bio">Bio</label>
                <textarea id="prof-bio" rows={3} maxLength={500} value={bio} onChange={(e) => setBio(e.target.value)} />
              </div>
              <div>
                <button type="submit" className="btn btn-primary">Save Profile</button>
              </div>
            </form>
          )}

          {section === 'account' && (
            <div style={{ display: 'grid', gap: '1.25rem' }}>
              <h2 style={{ margin: 0 }}>Account</h2>
              <form onSubmit={handleChangePassword} style={{ display: 'grid', gap: '0.5rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>Change Password</h3>
                <input type="password" placeholder="Current Password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                <input type="password" placeholder="New Password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
                <div><button type="submit" className="btn btn-primary">Update Password</button></div>
              </form>
              <form onSubmit={handleChangeEmail} style={{ display: 'grid', gap: '0.5rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>Change Email</h3>
                <input type="email" placeholder="New Email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} required />
                <input type="password" placeholder="Confirm Password" value={emailPassword} onChange={(e) => setEmailPassword(e.target.value)} required />
                <div><button type="submit" className="btn btn-primary">Update Email</button></div>
              </form>
              <div>
                <button type="button" className="btn btn-secondary" onClick={async () => { await logoutAll(); navigate('/login', { replace: true }); }}>
                  Log out of all devices
                </button>
              </div>
              <form onSubmit={handleCloseAccount} style={{ display: 'grid', gap: '0.5rem', borderTop: '1px solid var(--border)', paddingTop: '0.75rem' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', color: 'var(--danger, #e05a47)' }}>Close Account</h3>
                <input type="password" placeholder="Password to confirm" value={closePassword} onChange={(e) => setClosePassword(e.target.value)} required />
                <div><button type="submit" className="btn btn-danger">Close Account</button></div>
              </form>
            </div>
          )}

          {section === 'coach' && (
            <div style={{ display: 'grid', gap: '1.25rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <h2 style={{ margin: '0 0 0.25rem' }}>Coach</h2>
                  <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                    Choose a Coach to guide you through games and features.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  aria-label={coachVoice ? 'Mute coach voice' : 'Unmute coach voice'}
                  onClick={() => {
                    const next = !coachVoice;
                    setCoachVoice(next);
                    if (!next && typeof window !== 'undefined' && window.speechSynthesis) {
                      window.speechSynthesis.cancel();
                    }
                    updateCoachPref({ coach_voice: next }, next ? selectedCoach : null);
                  }}
                >
                  {coachVoice ? '🔊' : '🔇'}
                </button>
              </div>

              {selectedCoach && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                  <CoachAvatar color={selectedCoach.avatar_color} name={selectedCoach.name} mood="happy" size={76} />
                  <div
                    style={{
                      flex: 1,
                      minWidth: 220,
                      background: '#fff',
                      color: '#1e1e1e',
                      padding: '0.85rem 1rem',
                      borderRadius: 10,
                      fontWeight: 500,
                    }}
                  >
                    {selectedCoach.intro_quote}
                  </div>
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '0.75rem' }}>
                {coaches.map((c) => {
                  const isSelected = Number(coachId) === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCoachId(c.id);
                        updateCoachPref({ coach_id: c.id }, c);
                      }}
                      style={{
                        display: 'grid',
                        justifyItems: 'center',
                        gap: '0.35rem',
                        padding: '0.6rem',
                        borderRadius: 10,
                        border: isSelected ? '2px solid #81b64c' : '2px solid transparent',
                        background: 'var(--bg-surface-2)',
                        color: isSelected ? '#81b64c' : 'var(--text-primary)',
                        cursor: 'pointer',
                      }}
                    >
                      <CoachAvatar color={c.avatar_color} name={c.name} mood="neutral" size={64} />
                      <strong style={{ fontSize: '0.9rem' }}>{c.name}</strong>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{c.specialty}</span>
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'grid', gap: '0.65rem', borderTop: '1px solid var(--border)', paddingTop: '1rem' }}>
                <h3 style={{ margin: 0, fontSize: '1.05rem' }}>General</h3>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Enable Coach</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Coach is always enabled</div>
                  </div>
                  <input type="checkbox" checked disabled aria-label="Enable Coach" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: 0.6 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Reminders (Coming soon)</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Coach will remind you to practice</div>
                  </div>
                  <input type="checkbox" checked={false} disabled aria-label="Reminders" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <label htmlFor="coach-voice" style={{ fontWeight: 600, display: 'block' }}>Voice</label>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Coach will speak out loud using browser speech</span>
                  </div>
                  <input
                    id="coach-voice"
                    type="checkbox"
                    checked={coachVoice}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setCoachVoice(next);
                      updateCoachPref({ coach_voice: next }, next ? selectedCoach : null);
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', opacity: 0.6 }}>
                  <div>
                    <div style={{ fontWeight: 600 }}>Skills (Coming soon)</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Coach will highlight skills and areas of improvement</div>
                  </div>
                  <input type="checkbox" checked={false} disabled aria-label="Skills" />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <label htmlFor="coach-autosave" style={{ fontWeight: 600, display: 'block' }}>Auto-Save Coach Games</label>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Coach games will auto-save to your game history</span>
                  </div>
                  <input
                    id="coach-autosave"
                    type="checkbox"
                    checked={coachAutosave}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setCoachAutosave(next);
                      updateCoachPref({ coach_autosave: next });
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {['interface', 'social', 'notifications', 'membership', 'accessibility'].includes(section) && (
            <div>
              <h2 style={{ margin: '0 0 0.5rem' }}>
                {SETTINGS_SECTIONS.find((s) => s.key === section)?.label}
              </h2>
              <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Coming soon</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
