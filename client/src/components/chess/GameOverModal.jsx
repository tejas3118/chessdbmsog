import { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { CoachAvatar } from '../CoachAvatar.jsx';
import { speakCoachLine, stopCoachSpeech } from '../../utils/coachSpeech.js';

const REASON_LABELS = {
  checkmate: 'By Checkmate',
  stalemate: 'By Stalemate',
  threefold_repetition: 'By Threefold Repetition',
  insufficient_material: 'By Insufficient Material',
  fifty_move: 'By Fifty-Move Rule',
  draw: 'By Draw',
  draw_agreement: 'By Agreement',
  resignation: 'By Resignation',
  timeout: 'By Timeout',
  abandonment: 'By Abandonment',
  aborted: 'Game Aborted',
  king_of_the_hill: 'King reached the hill',
  three_check: 'Third check',
};

// Priority order: Brilliant > Great > Blunder > Mistake > Best
export const SUMMARY_BADGES = [
  { key: 'brilliant', label: 'Brilliant', color: '#1b9c9b', priority: 1 },
  { key: 'great', label: 'Great', color: '#4598c7', priority: 2 },
  { key: 'blunder', label: 'Blunder', color: '#e05a47', priority: 3 },
  { key: 'mistake', label: 'Mistake', color: '#b76821', priority: 4 },
  { key: 'best', label: 'Best', color: '#81b64c', priority: 5 },
];

export function getPrioritizedSummaryBadges(counts, { includeZero = true } = {}) {
  const safe = counts || {};
  const list = SUMMARY_BADGES.map((badge) => ({
    ...badge,
    count: safe[badge.key] ?? 0,
  }));
  const filtered = includeZero ? list : list.filter((item) => item.count > 0);
  return filtered.sort((a, b) => {
    const aHas = a.count > 0 ? 0 : 1;
    const bHas = b.count > 0 ? 0 : 1;
    if (aHas !== bHas) return aHas - bHas;
    return a.priority - b.priority;
  });
}

function buildSummaryText({ counts, hasCounts, analysisError, progress, total, result }) {
  if (!hasCounts) {
    if (analysisError) return 'Game over! Open Game Review to analyze this match.';
    if (total > 0 && progress > 0) return `Analyzing your game... (${progress}/${total})`;
    return 'Analyzing your game...';
  }
  const brilliant = counts.brilliant ?? 0;
  const great = counts.great ?? 0;
  const blunders = counts.blunder ?? 0;
  const mistakes = counts.mistake ?? 0;
  const best = counts.best ?? 0;

  if (brilliant > 0) {
    return `Brilliant! ${brilliant} brilliant, ${great} great, ${blunders} blunders, ${mistakes} mistakes.`;
  }
  if (great > 0 && blunders === 0) {
    return `Strong game! ${great} great, ${best} best, ${mistakes} mistakes.`;
  }
  if (blunders > 0) {
    return `${result === '1/2-1/2' ? 'Close game!' : 'Nice effort!'} ${blunders} blunders, ${mistakes} mistakes. Review key moments in Game Review.`;
  }
  if (mistakes > 0) {
    return `${result === '1/2-1/2' ? 'Close game!' : 'Good fight!'} ${mistakes} mistakes, ${best} best moves. Check Game Review for tips.`;
  }
  return `Clean game! ${best} best moves. No mistakes or blunders!`;
}

export function GameOverModal({
  gameOver,
  variant = 'standard',
  ratingDelta = null,
  counts = null,
  partialCounts = null,
  analyzing = false,
  progress = 0,
  total = 0,
  analysisError = null,
  onNewGame,
  onRematch = null,
  onReview = null,
  rematchLabel = 'Rematch',
  onClose,
}) {
  const { preferences } = useAuth() || {};
  const [coach, setCoach] = useState(null);

  useEffect(() => {
    if (!gameOver || variant !== 'standard') return;
    apiFetch('/api/users/coaches')
      .then((d) => {
        const list = d.coaches || [];
        const id = preferences?.coach_id ?? 1;
        setCoach(list.find((c) => c.id === Number(id)) || list[0] || null);
      })
      .catch(() => {});
  }, [gameOver, preferences?.coach_id, variant]);

  const title =
    gameOver?.result === '1-0'
      ? 'White Wins!'
      : gameOver?.result === '0-1'
      ? 'Black Wins!'
      : gameOver?.reason === 'aborted'
      ? 'Game Aborted'
      : 'Draw!';

  const showStats = variant === 'standard' && gameOver?.reason !== 'aborted';
  const hasCounts = counts !== null && counts !== undefined;
  const isWaitingForAnalysis = showStats && !hasCounts && !analysisError;
  const liveBadges = isWaitingForAnalysis && partialCounts
    ? getPrioritizedSummaryBadges(partialCounts, { includeZero: false })
    : [];
  const finalBadges = hasCounts
    ? getPrioritizedSummaryBadges(counts, { includeZero: true })
    : [];
  const pct = total > 0 ? Math.min(100, Math.round((progress / total) * 100)) : 0;

  const summaryText = buildSummaryText({
    counts,
    hasCounts,
    analysisError,
    progress,
    total,
    result: gameOver?.result,
  });

  useEffect(() => {
    if (!gameOver || !coach || variant !== 'standard' || !hasCounts) return;
    const voiceOn = preferences?.coach_voice !== undefined ? Boolean(preferences.coach_voice) : true;
    if (!voiceOn) return;
    speakCoachLine({
      text: summaryText,
      voiceId: coach.voice_id || 'af_heart',
      pitch: coach.voice_pitch ?? 1,
      rate: coach.voice_rate ?? 1,
      maxMs: 4000,
    });
    return () => stopCoachSpeech();
  }, [gameOver, coach, summaryText, preferences?.coach_voice, variant, hasCounts]);

  if (!gameOver) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Game Over"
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
      <div className="card" style={{ maxWidth: 440, width: '100%', textAlign: 'center', display: 'grid', gap: '0.85rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span />
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button type="button" className="btn btn-secondary" onClick={onClose} aria-label="Close" style={{ padding: '0.25rem 0.55rem' }}>
            ✕
          </button>
        </div>

        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
          {REASON_LABELS[gameOver.reason] || gameOver.reason}
        </p>

        {ratingDelta != null && (
          <p style={{ margin: 0, fontWeight: 700, fontSize: '1.15rem', color: ratingDelta >= 0 ? 'var(--accent)' : 'var(--danger)' }}>
            Rating: {ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}
          </p>
        )}

        {coach && showStats && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textAlign: 'left' }}>
            <CoachAvatar color={coach.avatar_color} name={coach.name} mood="happy" size={52} />
            <div style={{ flex: 1, background: '#fff', color: '#1e1e1e', padding: '0.55rem 0.75rem', borderRadius: 8, fontSize: '0.85rem' }}>
              {summaryText}
            </div>
          </div>
        )}

        {showStats && (
          analyzing || isWaitingForAnalysis ? (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: '0.85rem',
                background: 'var(--bg-surface-2)',
                borderRadius: 8,
                color: 'var(--text-secondary)',
                fontWeight: 600,
                display: 'grid',
                gap: '0.6rem',
              }}
            >
              <div>
                Analyzing...{total > 0 && progress > 0 ? ` (${progress}/${total})` : ''}
              </div>
              {total > 0 && (
                <div style={{ height: 6, borderRadius: 999, background: 'var(--bg-input)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: 'var(--accent)',
                      transition: 'width 0.2s ease',
                    }}
                  />
                </div>
              )}
              {liveBadges.length > 0 && (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `repeat(${Math.min(liveBadges.length, 5)}, minmax(0, 1fr))`,
                    gap: '0.4rem',
                  }}
                >
                  {liveBadges.map((badge) => (
                    <div
                      key={badge.key}
                      style={{
                        padding: '0.4rem 0.25rem',
                        background: 'var(--bg-surface)',
                        borderRadius: 8,
                        border: `1px solid ${badge.color}`,
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text-primary)' }}>
                        {badge.count}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: badge.color, fontWeight: 600 }}>
                        {badge.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : analysisError && !hasCounts ? (
            <div
              style={{
                padding: '0.75rem',
                background: 'var(--bg-surface-2)',
                borderRadius: 8,
                color: 'var(--text-muted)',
                fontSize: '0.86rem',
              }}
            >
              Analysis unavailable
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))', gap: '0.4rem' }}>
              {finalBadges.map((badge) => (
                <div
                  key={badge.key}
                  style={{
                    padding: '0.45rem 0.25rem',
                    background: 'var(--bg-surface-2)',
                    borderRadius: 8,
                    border: badge.count > 0 ? `1px solid ${badge.color}` : '1px solid transparent',
                    opacity: badge.count > 0 ? 1 : 0.65,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    {badge.count}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: badge.color, fontWeight: 600 }}>
                    {badge.label}
                  </div>
                </div>
              ))}
            </div>
          )
        )}

        {(onReview || variant === 'standard') && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={!onReview}
            onClick={onReview || undefined}
            style={{ width: '100%' }}
          >
            Game Review
          </button>
        )}

        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" onClick={onNewGame} style={{ flex: 1 }}>
            New Game
          </button>
          {onRematch && (
            <button type="button" className="btn btn-secondary" onClick={onRematch} style={{ flex: 1 }}>
              {rematchLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
