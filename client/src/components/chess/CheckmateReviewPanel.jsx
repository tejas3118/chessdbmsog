import { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { CoachAvatar } from '../CoachAvatar.jsx';
import { speakCoachLine, stopCoachSpeech } from '../../utils/coachSpeech.js';

export const REVIEW_COUNT_ROWS = [
  { key: 'brilliant', label: 'Brilliant', color: '#1b9c9b', symbol: '!!' },
  { key: 'great', label: 'Great', color: '#4598c7', symbol: '!' },
  { key: 'best', label: 'Best', color: '#81b64c', symbol: '★' },
  { key: 'excellent', label: 'Excellent', color: '#78b83f', symbol: '👍' },
  { key: 'mistake', label: 'Mistake', color: '#e69138', symbol: '?' },
  { key: 'blunder', label: 'Blunder', color: '#e05a47', symbol: '??' },
];

export function getCheckmatePopupTitle({ result, userColor = null }) {
  const winnerColor = result === '1-0' ? 'w' : result === '0-1' ? 'b' : null;
  if (!winnerColor) return 'Game Over';
  if (userColor === 'w' || userColor === 'b') {
    return winnerColor === userColor ? 'You won!' : 'You lost';
  }
  return winnerColor === 'w' ? 'White Won' : 'Black Won';
}

export function pickTopReviewCards(counts = {}) {
  const items = REVIEW_COUNT_ROWS.map((row) => ({
    ...row,
    count: counts?.[row.key] ?? 0,
  }));
  const nonZero = items.filter((item) => item.count > 0);
  if (nonZero.length >= 3) {
    // Prioritize: Brilliant > Great > Best > Blunder > Mistake > Excellent
    const order = ['brilliant', 'great', 'best', 'blunder', 'mistake', 'excellent'];
    return [...nonZero]
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
      .slice(0, 3);
  }
  const picked = [...nonZero];
  for (const fallbackKey of ['best', 'excellent', 'blunder', 'mistake']) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.key === fallbackKey)) {
      const found = items.find((i) => i.key === fallbackKey);
      if (found) picked.push(found);
    }
  }
  return picked.slice(0, 3);
}

function buildCoachSpeech({
  hasAnalysis,
  analysisError,
  progress,
  total,
  result,
  userColor,
  accuracies,
  countsBySide,
}) {
  if (!hasAnalysis) {
    if (analysisError) {
      return 'I could not finish analyzing this game right now. Click Retry to run the analysis again.';
    }
    if (total > 0 && progress > 0) {
      return `Analyzing your game (${progress}/${total}). Your full breakdown will appear in a moment.`;
    }
    return 'Analyzing your game now. Your full breakdown will appear in a moment.';
  }

  const wAcc = Math.round((accuracies?.w ?? 0) * 10) / 10;
  const bAcc = Math.round((accuracies?.b ?? 0) * 10) / 10;
  const wCounts = countsBySide?.w || {};
  const bCounts = countsBySide?.b || {};
  const winnerColor = result === '1-0' ? 'w' : 'b';
  const winnerLabel = winnerColor === 'w' ? 'White' : 'Black';

  if (userColor === 'w' || userColor === 'b') {
    const mine = userColor === 'w' ? wCounts : bCounts;
    const myAcc = userColor === 'w' ? wAcc : bAcc;
    const won = winnerColor === userColor;
    const blunders = mine.blunder ?? 0;
    const mistakes = mine.mistake ?? 0;
    const brilliant = mine.brilliant ?? 0;

    if (won && brilliant > 0) {
      return `Brilliant finish at ${myAcc}% accuracy! Let’s review your sharpest moves together.`;
    }
    if (won) {
      return `Well played! You finished at ${myAcc}% accuracy. Let’s look at what went right and how to keep improving.`;
    }
    if (blunders > 0) {
      return `You played really well and were close to turning it around (${myAcc}% accuracy, ${blunders} blunder${blunders === 1 ? '' : 's'}). Let’s look at where things changed.`;
    }
    return `Good fight at ${myAcc}% accuracy with ${mistakes} mistake${mistakes === 1 ? '' : 's'}. Let’s look at what went right and where things changed.`;
  }

  const winAcc = winnerColor === 'w' ? wAcc : bAcc;
  const loseAcc = winnerColor === 'w' ? bAcc : wAcc;
  return `${winnerLabel} delivered checkmate at ${winAcc}% accuracy against ${loseAcc}%. Let’s look at what went right and where things changed.`;
}

function BadgeGlyph({ badge }) {
  if (badge.key === 'best') {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
        <path d="M12 2.5l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3 6.2 20.4l1.1-6.5-4.7-4.6 6.5-.9L12 2.5z" />
      </svg>
    );
  }
  if (badge.key === 'excellent') {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
        <path d="M7 11v9H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3zm2 9V10l4.3-6.1a1.5 1.5 0 0 1 2.7.9V9h3.8a2 2 0 0 1 2 2.3l-1.1 7A2 2 0 0 1 18.7 20H9z" />
      </svg>
    );
  }
  return (
    <span style={{ fontSize: '0.82rem', fontWeight: 900, lineHeight: 1, color: '#fff' }}>
      {badge.symbol}
    </span>
  );
}

function ClockRatingIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 44 44" aria-hidden="true">
      <rect x="18" y="3" width="8" height="4" rx="1.5" fill="#81b64c" />
      <rect x="20.5" y="7" width="3" height="4" fill="#5c8a31" />
      <circle cx="22" cy="24" r="15" fill="#81b64c" stroke="#5c8a31" strokeWidth="2.5" />
      <circle cx="22" cy="24" r="10.5" fill="#f3f1ed" />
      <path d="M22 24L22 16.5L26 24Z" fill="#59554e" />
      <circle cx="22" cy="24" r="2" fill="#302e2b" />
    </svg>
  );
}

export function CheckmateReviewPanel({
  result = '1-0',
  userColor = null,
  winnerName = null,
  rating = null,
  ratingDelta = null,
  accuracies = null,
  countsBySide = null,
  analyzing = false,
  progress = 0,
  total = 0,
  analysisError = null,
  onRetry = null,
  onReview = null,
  onNewGame = null,
  onRematch = null,
  newGameLabel = 'New Game',
  rematchLabel = 'Rematch',
  onClose,
}) {
  const { preferences } = useAuth() || {};
  const [coach, setCoach] = useState(null);
  const [showAllCounts, setShowAllCounts] = useState(false);

  useEffect(() => {
    apiFetch('/api/users/coaches')
      .then((d) => {
        const list = d.coaches || [];
        const id = preferences?.coach_id ?? 1;
        setCoach(list.find((c) => c.id === Number(id)) || list[0] || null);
      })
      .catch(() => {});
  }, [preferences?.coach_id]);

  const hasAnalysis = Boolean(countsBySide?.w && countsBySide?.b && accuracies);
  const isWaiting = !hasAnalysis && !analysisError;
  const pct = total > 0 ? Math.min(100, Math.round((progress / total) * 100)) : 0;
  const title = getCheckmatePopupTitle({ result, userColor });

  const focusColor = userColor === 'w' || userColor === 'b'
    ? userColor
    : result === '1-0'
      ? 'w'
      : 'b';
  const topCards = hasAnalysis ? pickTopReviewCards(countsBySide[focusColor]) : [];

  const message = buildCoachSpeech({
    hasAnalysis,
    analysisError,
    progress,
    total,
    result,
    userColor,
    accuracies,
    countsBySide,
  });

  useEffect(() => {
    if (!coach || !hasAnalysis) return undefined;
    const voiceOn = preferences?.coach_voice !== undefined ? Boolean(preferences.coach_voice) : true;
    if (!voiceOn) return undefined;
    speakCoachLine({
      text: message,
      voiceId: coach.voice_id || 'af_heart',
      pitch: coach.voice_pitch ?? 1,
      rate: coach.voice_rate ?? 1,
      maxMs: 4500,
    });
    return () => stopCoachSpeech();
  }, [coach, hasAnalysis, message, preferences?.coach_voice]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Review"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.68)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0.75rem',
        zIndex: 50,
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          maxHeight: '94vh',
          overflowY: 'auto',
          position: 'relative',
          background: '#262522',
          border: '1px solid #3c3a36',
          borderRadius: 14,
          padding: '1.35rem 1.15rem 1.15rem',
          boxShadow: '0 22px 60px rgba(0, 0, 0, 0.6)',
          display: 'grid',
          gap: '1rem',
        }}
      >
        {/* Close button */}
        <button
          type="button"
          aria-label="Close coach review"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            background: 'transparent',
            border: 'none',
            color: '#9b978f',
            fontSize: '1.25rem',
            lineHeight: 1,
            cursor: 'pointer',
            padding: '0.25rem',
          }}
        >
          ✕
        </button>

        {/* Title & subtitle */}
        <div style={{ textAlign: 'center', paddingTop: '0.1rem' }}>
          <h2 style={{ margin: 0, fontSize: '1.9rem', fontWeight: 900, letterSpacing: '-0.02em', color: '#f3f1ed' }}>
            {title}
          </h2>
          <p style={{ margin: '0.2rem 0 0', fontSize: '0.96rem', fontWeight: 700, color: '#c4c0b7' }}>
            By Checkmate{winnerName && !userColor ? ` · ${winnerName}` : ''}
          </p>
        </div>

        {/* Rating row (shown when rating or delta exists) */}
        {(rating != null || ratingDelta != null) && (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.75rem', padding: '0.15rem 0' }}>
            <ClockRatingIcon />
            <div style={{ textAlign: 'left' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
                {rating != null && (
                  <span style={{ fontSize: '1.95rem', fontWeight: 900, lineHeight: 1, color: '#f3f1ed' }}>
                    {rating}
                  </span>
                )}
                {ratingDelta != null && (
                  <span
                    style={{
                      fontSize: '1.05rem',
                      fontWeight: 800,
                      color: ratingDelta >= 0 ? '#81b64c' : '#c4c0b7',
                    }}
                  >
                    {ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#b5b1a8', fontWeight: 600 }}>Rating</div>
            </div>
          </div>
        )}

        {/* Coach avatar + speech bubble */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginTop: '0.1rem' }}>
          <div style={{ flexShrink: 0 }}>
            <CoachAvatar
              color={coach?.avatar_color || '#7c2d12'}
              name={coach?.name || 'Coach'}
              mood={userColor && ((result === '1-0' && userColor === 'w') || (result === '0-1' && userColor === 'b')) ? 'happy' : 'neutral'}
              size={72}
            />
          </div>
          <div
            style={{
              position: 'relative',
              flex: 1,
              background: '#ffffff',
              color: '#22211e',
              padding: '0.75rem 0.9rem',
              borderRadius: 12,
              fontSize: '0.94rem',
              lineHeight: 1.38,
              fontWeight: 600,
              boxShadow: '0 4px 12px rgba(0,0,0,0.22)',
            }}
          >
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: -8,
                top: '50%',
                transform: 'translateY(-50%)',
                width: 0,
                height: 0,
                borderTop: '8px solid transparent',
                borderBottom: '8px solid transparent',
                borderRight: '9px solid #ffffff',
              }}
            />
            {message}
          </div>
        </div>

        {/* Stat cards / Analyzing / Error */}
        {analyzing || isWaiting ? (
          <div
            role="status"
            aria-live="polite"
            style={{
              padding: '0.95rem',
              background: '#312f2c',
              borderRadius: 10,
              display: 'grid',
              gap: '0.55rem',
              textAlign: 'center',
            }}
          >
            <div style={{ fontWeight: 700, color: '#f3f1ed' }}>
              Analyzing...{total > 0 && progress > 0 ? ` (${progress}/${total})` : ''}
            </div>
            {total > 0 && (
              <div style={{ height: 7, borderRadius: 999, background: '#1e1d1b', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${pct}%`,
                    height: '100%',
                    background: '#81b64c',
                    transition: 'width 0.2s ease',
                  }}
                />
              </div>
            )}
          </div>
        ) : analysisError && !hasAnalysis ? (
          <div
            role="alert"
            className="alert alert-error"
            style={{
              margin: 0,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              flexWrap: 'wrap',
            }}
          >
            <span>Analysis failed: {analysisError}</span>
            {onRetry && (
              <button type="button" className="btn btn-secondary" onClick={onRetry}>
                Retry
              </button>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '0.55rem' }}>
            {/* 3 prominent cards matching the reference layout */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.55rem' }}>
              {topCards.map((card) => (
                <div
                  key={card.key}
                  style={{
                    background: '#312f2c',
                    borderRadius: 10,
                    padding: '0.7rem 0.45rem',
                    textAlign: 'center',
                    display: 'grid',
                    gap: '0.28rem',
                    justifyItems: 'center',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span
                      style={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        background: card.color,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <BadgeGlyph badge={card} />
                    </span>
                    <strong style={{ fontSize: '1.15rem', fontWeight: 800, color: card.color }}>
                      {card.count}
                    </strong>
                  </div>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: card.color }}>
                    {card.label}
                  </span>
                </div>
              ))}
            </div>

            {/* Compact accuracy summary + optional both-sides breakdown */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.8rem',
                color: '#bab6ad',
                padding: '0 0.15rem',
                flexWrap: 'wrap',
              }}
            >
              <span>
                Accuracy — White <strong style={{ color: '#f3f1ed' }}>{accuracies.w.toFixed(1)}%</strong> · Black{' '}
                <strong style={{ color: '#f3f1ed' }}>{accuracies.b.toFixed(1)}%</strong>
              </span>
              <button
                type="button"
                className="btn-link"
                style={{ fontSize: '0.78rem' }}
                onClick={() => setShowAllCounts((v) => !v)}
              >
                {showAllCounts ? 'Hide details' : 'Both sides'}
              </button>
            </div>

            {showAllCounts && (
              <div
                style={{
                  background: '#312f2c',
                  borderRadius: 8,
                  padding: '0.5rem 0.7rem',
                  display: 'grid',
                  gap: '0.25rem',
                  fontSize: '0.82rem',
                }}
              >
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 52px 52px', fontWeight: 700, color: '#9b978f', textAlign: 'center' }}>
                  <span style={{ textAlign: 'left' }}>Move type</span>
                  <span>White</span>
                  <span>Black</span>
                </div>
                {REVIEW_COUNT_ROWS.filter((r) => r.key !== 'excellent').map((row) => (
                  <div
                    key={row.key}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 52px 52px',
                      textAlign: 'center',
                      borderTop: '1px solid #44423e',
                      paddingTop: '0.22rem',
                    }}
                  >
                    <span style={{ textAlign: 'left', color: row.color, fontWeight: 600 }}>{row.label}</span>
                    <strong style={{ color: '#f3f1ed' }}>{countsBySide.w[row.key] ?? 0}</strong>
                    <strong style={{ color: '#f3f1ed' }}>{countsBySide.b[row.key] ?? 0}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Primary Game Review button */}
        <button
          type="button"
          disabled={!onReview}
          onClick={onReview || undefined}
          style={{
            width: '100%',
            padding: '0.85rem 1rem',
            borderRadius: 10,
            border: 'none',
            background: '#81b64c',
            boxShadow: '0 4px 0 #537a2e',
            color: '#fff',
            fontSize: '1.15rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.55rem',
            cursor: onReview ? 'pointer' : 'not-allowed',
            opacity: onReview ? 1 : 0.55,
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="10.5" fill="#fff" />
            <path
              d="M12 5.4l2 4.1 4.5.7-3.25 3.1.8 4.45L12 15.6l-4.05 2.15.8-4.45L5.5 10.2 10 9.5l2-4.1z"
              fill="#81b64c"
            />
          </svg>
          <span>Game Review</span>
        </button>

        {/* Secondary action buttons */}
        <div style={{ display: 'grid', gridTemplateColumns: onRematch ? '1fr 1fr' : '1fr', gap: '0.55rem' }}>
          {onNewGame && (
            <button
              type="button"
              onClick={onNewGame}
              style={{
                padding: '0.7rem 0.85rem',
                borderRadius: 10,
                border: 'none',
                background: '#3d3b37',
                boxShadow: '0 3px 0 #2b2926',
                color: '#f3f1ed',
                fontSize: '0.96rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {newGameLabel}
            </button>
          )}
          {onRematch && (
            <button
              type="button"
              onClick={onRematch}
              style={{
                padding: '0.7rem 0.85rem',
                borderRadius: 10,
                border: 'none',
                background: '#3d3b37',
                boxShadow: '0 3px 0 #2b2926',
                color: '#f3f1ed',
                fontSize: '0.96rem',
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {rematchLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
