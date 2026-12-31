const SYMBOLS = {
  w: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛' },
  b: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕' },
};

export function PlayerCard({
  name,
  rating,
  color = 'w',
  captured = [],
  materialAdvantage = 0,
  isTurn = false,
  checks = null,
}) {
  const capturedColor = color === 'w' ? 'b' : 'w';

  return (
    <div
      className="card"
      style={{
        padding: '0.65rem 0.9rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '0.75rem',
        borderColor: isTurn ? 'var(--accent)' : 'var(--border)',
      }}
    >
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span
            aria-hidden="true"
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: color === 'w' ? '#f3f1ed' : '#171614',
              border: '1px solid var(--border)',
              display: 'inline-block',
            }}
          />
          <strong>{name}</strong>
          {checks != null && <span aria-label={`${checks} of 3 checks`} style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
            Checks {checks}/3
          </span>}
          {rating != null && (
            <span style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              ({rating})
            </span>
          )}
        </div>
        <div
          style={{
            fontSize: '0.95rem',
            color: 'var(--text-secondary)',
            minHeight: '1.2rem',
          }}
        >
          {captured.map((p, i) => (
            <span key={i}>{SYMBOLS[capturedColor][p] || p}</span>
          ))}
          {materialAdvantage > 0 && (
            <span style={{ marginLeft: '0.35rem', fontSize: '0.82rem' }}>
              +{materialAdvantage}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
