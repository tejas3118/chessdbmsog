import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Chessboard } from 'react-chessboard';
import { apiFetch } from '../api/client.js';
import { emitWithAck } from '../api/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useGameSocket } from '../hooks/useGameSocket.js';

export function PlayPage() {
  const { user, ratings } = useAuth();
  const navigate = useNavigate();

  const [timeControls, setTimeControls] = useState([]);
  const [openChallenges, setOpenChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeGame, setActiveGame] = useState(null);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/games/active')
      .then((d) => setActiveGame(d.game || null))
      .catch(() => {});
  }, [user]);

  const handleResignActive = async () => {
    if (!activeGame) return;
    try {
      await apiFetch(`/api/games/${activeGame.id}/resign`, { method: 'POST' });
      setActiveGame(null);
      setError('');
    } catch (err) {
      setError(err.message || 'Failed to end active game.');
    }
  };

  // Quick play queue state
  const [searching, setSearching] = useState(false);
  const [searchLabel, setSearchLabel] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [ratedQuick, setRatedQuick] = useState(true);

  // Custom challenge modal
  const [showCustom, setShowCustom] = useState(false);
  const [customMode, setCustomMode] = useState('preset'); // 'preset' | 'custom'
  const [selectedTcId, setSelectedTcId] = useState('');
  const [customMins, setCustomMins] = useState(5);
  const [customInc, setCustomInc] = useState(3);
  const [customRated, setCustomRated] = useState(true);
  const [colorPref, setColorPref] = useState('random');
  const [ratingRange, setRatingRange] = useState('any');
  const [friends, setFriends] = useState([]);
  const [targetFriendId, setTargetFriendId] = useState('');
  const [createdLink, setCreatedLink] = useState('');

  const loadOpenChallenges = useCallback(async () => {
    try {
      const chData = await apiFetch('/api/challenges/open');
      setOpenChallenges(chData.challenges || []);
    } catch (err) {
      setError(err.message || 'Failed to load open challenges.');
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch('/api/challenges/time-controls'),
      apiFetch('/api/challenges/open'),
      apiFetch('/api/friends').catch(() => ({ friends: [] })),
    ])
      .then(([tcData, chData, fData]) => {
        if (!active) return;
        const tcs = tcData.timeControls || [];
        setTimeControls(tcs);
        if (tcs.length > 0) {
          setSelectedTcId((prev) => prev || String(tcs[0].id));
        }
        setOpenChallenges(chData.challenges || []);
        setFriends(fData.friends || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load play lobby.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!searching) {
      setElapsedSec(0);
      return undefined;
    }
    const id = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [searching]);

  const socketHandlers = useMemo(
    () => ({
      'game:start': (data) => {
        setSearching(false);
        navigate(`/game/${data.gameId}`);
      },
      'challenge:open_created': (data) => {
        if (data?.challenge) {
          setOpenChallenges((prev) =>
            prev.some((c) => c.id === data.challenge.id)
              ? prev
              : [data.challenge, ...prev]
          );
        }
      },
      'challenge:open_removed': (data) => {
        if (data?.challengeId) {
          setOpenChallenges((prev) => prev.filter((c) => c.id !== data.challengeId));
        }
      },
    }),
    [navigate]
  );
  useGameSocket(socketHandlers);

  const grouped = useMemo(() => {
    const groups = { bullet: [], blitz: [], rapid: [] };
    for (const tc of timeControls) {
      if (groups[tc.time_class]) groups[tc.time_class].push(tc);
    }
    return groups;
  }, [timeControls]);

  const handleQuickPlay = async (tc) => {
    setError('');
    try {
      const res = await emitWithAck('queue:join', {
        time_control_id: tc.id,
        is_rated: ratedQuick,
      });
      if (res?.matched && res.game) {
        navigate(`/game/${res.game.gameId}`);
      } else {
        setSearchLabel(`${tc.label} (${ratedQuick ? 'Rated' : 'Casual'})`);
        setSearching(true);
      }
    } catch (err) {
      setError(
        err.code === 'ALREADY_IN_GAME'
          ? 'ALREADY_IN_GAME: You already have an active game in progress.'
          : err.message
      );
    }
  };

  const handleCancelSearch = async () => {
    setSearching(false);
    try {
      await emitWithAck('queue:leave');
    } catch {
      // ignore
    }
  };

  const handleCreateCustom = async (asLink) => {
    setError('');
    setCreatedLink('');
    try {
      const myRapid = ratings.find((r) => r.category === 'rapid')?.rating ?? 1200;
      const offset = ratingRange === 'any' ? null : Number(ratingRange);

      const body = {
        ...(customMode === 'preset'
          ? { time_control_id: Number(selectedTcId) }
          : { base: Number(customMins) * 60, increment: Number(customInc) }),
        is_rated: customRated,
        color_preference: customRated ? 'random' : colorPref,
        rating_min: offset != null ? Math.max(100, myRapid - offset) : null,
        rating_max: offset != null ? myRapid + offset : null,
        target_user_id: targetFriendId ? Number(targetFriendId) : null,
        link: asLink,
      };

      const data = await apiFetch('/api/challenges', {
        method: 'POST',
        body: JSON.stringify(body),
      });

      if (asLink && data.challenge?.link_token) {
        setCreatedLink(`${window.location.origin}/join/${data.challenge.link_token}`);
      } else {
        setShowCustom(false);
        await loadOpenChallenges();
      }
    } catch (err) {
      setError(
        err.code === 'ALREADY_IN_GAME'
          ? 'ALREADY_IN_GAME: Finish your active game before creating a challenge.'
          : err.message
      );
    }
  };

  const handleAccept = async (challengeId) => {
    setError('');
    try {
      const data = await apiFetch(`/api/challenges/${challengeId}/accept`, {
        method: 'POST',
      });
      if (data.game?.gameId) {
        navigate(`/game/${data.game.gameId}`);
      }
    } catch (err) {
      setError(
        err.code === 'ALREADY_IN_GAME'
          ? 'ALREADY_IN_GAME: You already have an active game.'
          : err.message
      );
    }
  };

  const handleCancelChallenge = async (challengeId) => {
    try {
      await apiFetch(`/api/challenges/${challengeId}/cancel`, { method: 'POST' });
      await loadOpenChallenges();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="grid" style={{ gap: '1.5rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ margin: 0 }}>Play Online</h1>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <Link to="/play/computer" className="btn btn-secondary">
            Play Bots
          </Link>
          <Link to="/play/local" className="btn btn-secondary">
            Local 2P Board
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setCreatedLink('');
              setShowCustom(true);
            }}
          >
            Custom Challenge
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span>{error}</span>
          {activeGame && (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Link to={activeGame.bot_id ? '/play/computer' : `/play/${activeGame.id}`} className="btn btn-primary">
                Resume
              </Link>
              <button type="button" className="btn btn-secondary" onClick={handleResignActive}>
                Resign / Abort
              </button>
            </div>
          )}
        </div>
      )}

      {!error && activeGame && (
        <div className="alert alert-success" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <span>You have an active {activeGame.bot_id ? 'bot ' : ''}game in progress.</span>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <Link to={activeGame.bot_id ? '/play/computer' : `/play/${activeGame.id}`} className="btn btn-primary">
              Resume
            </Link>
            <button type="button" className="btn btn-secondary" onClick={handleResignActive}>
              Resign / Abort
            </button>
          </div>
        </div>
      )}

      {searching ? (
        <section className="card" style={{ textAlign: 'center', padding: '2rem' }}>
          <h2 style={{ marginTop: 0 }}>Searching for opponent...</h2>
          <p style={{ color: 'var(--text-secondary)' }}>
            {searchLabel} · Elapsed: {Math.floor(elapsedSec / 60)}:
            {String(elapsedSec % 60).padStart(2, '0')}
          </p>
          <button type="button" className="btn btn-danger" onClick={handleCancelSearch}>
            Cancel Search
          </button>
        </section>
      ) : (
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Quick Play</h2>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={ratedQuick}
                onChange={(e) => setRatedQuick(e.target.checked)}
              />
              Rated Game
            </label>
          </div>

          {loading ? (
            <p>Loading time controls...</p>
          ) : (
            <div className="board-layout" style={{ alignItems: 'center' }}>
              <div style={{ width: 220, height: 220 }}>
                <Chessboard
                  id="lobby-board-preview"
                  position="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
                  boardWidth={220}
                  arePiecesDraggable={false}
                  showBoardNotation={false}
                />
              </div>
              <div className="grid" style={{ gap: '1rem' }}>
                {['bullet', 'blitz', 'rapid'].map((cls) => (
                  <div key={cls}>
                    <div className="stat-label" style={{ marginBottom: '0.4rem' }}>
                      {cls}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                      {grouped[cls].map((tc) => (
                        <button
                          key={tc.id}
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => handleQuickPlay(tc)}
                        >
                          {tc.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Open Challenges</h2>
          <button type="button" className="btn btn-secondary" onClick={loadOpenChallenges}>
            Refresh
          </button>
        </div>

        {openChallenges.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            No open challenges right now. Create one or use Quick Play!
          </p>
        ) : (
          <div className="grid" style={{ gap: '0.5rem' }}>
            {openChallenges.map((ch) => {
              const isMine = ch.creator_id === user?.id;
              return (
                <div
                  key={ch.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '0.65rem 0.85rem',
                    background: 'var(--bg-surface-2)',
                    borderRadius: 'var(--radius)',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{ch.creator_username}</strong> ({ch.creator_rating}) ·{' '}
                    <span>{ch.time_control_label}</span> ·{' '}
                    <span>{ch.is_rated ? 'Rated' : `Casual (${ch.color_preference})`}</span>
                  </div>
                  {isMine ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleCancelChallenge(ch.id)}
                    >
                      Cancel
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => handleAccept(ch.id)}
                    >
                      Accept
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {showCustom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Custom Challenge"
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
            zIndex: 40,
          }}
        >
          <div className="card" style={{ maxWidth: 440, width: '100%' }}>
            <h2 style={{ marginTop: 0 }}>Custom Challenge</h2>

            <div className="tabs">
              <button
                type="button"
                className={`tab-btn ${customMode === 'preset' ? 'active' : ''}`}
                onClick={() => setCustomMode('preset')}
              >
                Preset Time
              </button>
              <button
                type="button"
                className={`tab-btn ${customMode === 'custom' ? 'active' : ''}`}
                onClick={() => setCustomMode('custom')}
              >
                Custom Minutes
              </button>
            </div>

            {customMode === 'preset' ? (
              <div className="form-group">
                <label htmlFor="cc-tc">Time Control</label>
                <select
                  id="cc-tc"
                  value={selectedTcId}
                  onChange={(e) => setSelectedTcId(e.target.value)}
                >
                  {timeControls.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {tc.label} ({tc.time_class})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-2">
                <div className="form-group">
                  <label htmlFor="cc-mins">Minutes</label>
                  <input
                    id="cc-mins"
                    type="number"
                    min={1}
                    max={180}
                    value={customMins}
                    onChange={(e) => setCustomMins(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="cc-inc">Increment (sec)</label>
                  <input
                    id="cc-inc"
                    type="number"
                    min={0}
                    max={180}
                    value={customInc}
                    onChange={(e) => setCustomInc(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center' }}>
              <input
                id="cc-rated"
                type="checkbox"
                checked={customRated}
                onChange={(e) => setCustomRated(e.target.checked)}
              />
              <label htmlFor="cc-rated" style={{ margin: 0 }}>
                Rated
              </label>
            </div>

            {!customRated && (
              <div className="form-group">
                <label htmlFor="cc-color">I play as</label>
                <select
                  id="cc-color"
                  value={colorPref}
                  onChange={(e) => setColorPref(e.target.value)}
                >
                  <option value="random">Random</option>
                  <option value="white">White</option>
                  <option value="black">Black</option>
                </select>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="cc-friend">Opponent (Optional)</label>
              <select
                id="cc-friend"
                value={targetFriendId}
                onChange={(e) => setTargetFriendId(e.target.value)}
              >
                <option value="">Anyone (Open Challenge)</option>
                {friends.map((f) => (
                  <option key={f.id} value={f.id}>
                    @{f.username}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="cc-range">Rating Range</label>
              <select
                id="cc-range"
                value={ratingRange}
                onChange={(e) => setRatingRange(e.target.value)}
              >
                <option value="any">Any</option>
                <option value="25">±25</option>
                <option value="50">±50</option>
                <option value="100">±100</option>
                <option value="200">±200</option>
                <option value="400">±400</option>
              </select>
            </div>

            {createdLink && (
              <div className="alert alert-success">
                Challenge Link:{' '}
                <a href={createdLink} style={{ wordBreak: 'break-all' }}>
                  {createdLink}
                </a>
              </div>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleCreateCustom(false)}
              >
                Post Open Challenge
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleCreateCustom(true)}
              >
                Create Challenge Link
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCustom(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
