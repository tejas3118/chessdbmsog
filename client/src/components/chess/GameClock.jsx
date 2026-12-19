function formatTime(ms) {
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (totalSeconds < 10) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function GameClock({ timeMs, active = false, label }) {
  const low = timeMs <= 10000;
  return (
    <div
      aria-label={label}
      style={{
        fontVariantNumeric: 'tabular-nums',
        fontWeight: 800,
        fontSize: '1.25rem',
        padding: '0.4rem 0.75rem',
        borderRadius: 'var(--radius)',
        background: active ? 'var(--accent)' : 'var(--bg-surface-2)',
        color: active ? 'var(--accent-text)' : low ? 'var(--danger)' : 'var(--text-primary)',
        border: '1px solid var(--border)',
        minWidth: 88,
        textAlign: 'center',
      }}
    >
      {formatTime(timeMs)}
    </div>
  );
}
