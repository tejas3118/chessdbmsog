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

export function GameOverModal({
  gameOver,
  variant = 'standard',
  ratingDelta = null,
  counts = null,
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

  const mistakes = counts?.mistake ?? 0;
  const blunders = counts?.blunder ?? 0;
  const greatCount = counts?.great ?? 0;
  const bestCount = counts?.best ?? 0;
  const excellentCount = counts?.excellent ?? 0;

  const summaryText =
    gameOver?.result === '1/2-1/2'
      ? `Close game! ${mistakes} mistakes, ${blunders} blunders. Tip: review the key turning points.`
      : `Nice effort! ${mistakes} mistakes, ${blunders} blunders. Tip: check your best moves in Game Review.`;

  useEffect(() => {
    if (!gameOver || !coach || variant !== 'standard') return;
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
  }, [gameOver, coach, summaryText, preferences?.coach_voice, variant]);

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
      <div className="card" style={{ maxWidth: 400, width: '100%', textAlign: 'center', display: 'grid', gap: '0.85rem' }}>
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

        {coach && variant === 'standard' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textAlign: 'left' }}>
            <CoachAvatar color={coach.avatar_color} name={coach.name} mood="happy" size={52} />
            <div style={{ flex: 1, background: '#fff', color: '#1e1e1e', padding: '0.55rem 0.75rem', borderRadius: 8, fontSize: '0.85rem' }}>
              {summaryText}
            </div>
          </div>
        )}

        {variant === 'standard' && <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem' }}>
          <div style={{ padding: '0.45rem', background: 'var(--bg-surface-2)', borderRadius: 8 }}>
            <div style={{ fontWeight: 700 }}>{greatCount}</div>
            <div style={{ fontSize: '0.78rem', color: '#60a5fa' }}>Great</div>
          </div>
          <div style={{ padding: '0.45rem', background: 'var(--bg-surface-2)', borderRadius: 8 }}>
            <div style={{ fontWeight: 700 }}>{bestCount}</div>
            <div style={{ fontSize: '0.78rem', color: '#81b64c' }}>Best</div>
          </div>
          <div style={{ padding: '0.45rem', background: 'var(--bg-surface-2)', borderRadius: 8 }}>
            <div style={{ fontWeight: 700 }}>{excellentCount}</div>
            <div style={{ fontSize: '0.78rem', color: '#4ade80' }}>Excellent</div>
          </div>
        </div>}

        {(onReview || variant === 'standard') && <button
          type="button"
          className="btn btn-primary"
          disabled={!onReview}
          disabled={!onReview}
          onClick={onReview || undefined}
          style={{ width: '100%' }}
        >
          Game Review
        </button>}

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
