export function MoveList({ history, viewPly, onSelectPly }) {
  const pairs = [];
  for (let i = 0; i < history.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: history[i],
      black: history[i + 1] || null,
    });
  }

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSelectPly(Math.max(0, viewPly - 1));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSelectPly(Math.min(history.length, viewPly + 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSelectPly(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSelectPly(history.length);
    }
  };

  return (
    <div
      className="card"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      aria-label="Move list (use Left/Right arrow keys to step)"
      style={{ maxHeight: 320, overflowY: 'auto', padding: '0.75rem' }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '0.5rem',
        }}
      >
        <strong style={{ fontSize: '0.9rem' }}>Moves</strong>
        <div style={{ display: 'flex', gap: '0.25rem' }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.2rem 0.45rem', fontSize: '0.8rem' }}
            onClick={() => onSelectPly(0)}
            disabled={viewPly === 0}
            aria-label="First position"
          >
            |&lt;
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.2rem 0.45rem', fontSize: '0.8rem' }}
            onClick={() => onSelectPly(Math.max(0, viewPly - 1))}
            disabled={viewPly === 0}
            aria-label="Previous move"
          >
            &lt;
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.2rem 0.45rem', fontSize: '0.8rem' }}
            onClick={() => onSelectPly(Math.min(history.length, viewPly + 1))}
            disabled={viewPly === history.length}
            aria-label="Next move"
          >
            &gt;
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ padding: '0.2rem 0.45rem', fontSize: '0.8rem' }}
            onClick={() => onSelectPly(history.length)}
            disabled={viewPly === history.length}
            aria-label="Latest position"
          >
            &gt;|
          </button>
        </div>
      </div>

      {pairs.length === 0 ? (
        <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          No moves yet.
        </p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.9rem' }}>
          {pairs.map((p) => (
            <div
              key={p.moveNumber}
              style={{
                display: 'grid',
                gridTemplateColumns: '36px 1fr 1fr',
                gap: '0.35rem',
                alignItems: 'center',
              }}
            >
              <span style={{ color: 'var(--text-muted)' }}>{p.moveNumber}.</span>
              <button
                type="button"
                onClick={() => onSelectPly(p.white.ply)}
                style={{
                  textAlign: 'left',
                  padding: '0.2rem 0.4rem',
                  borderRadius: 4,
                  border: 'none',
                  cursor: 'pointer',
                  background:
                    viewPly === p.white.ply ? 'var(--accent)' : 'transparent',
                  color:
                    viewPly === p.white.ply
                      ? 'var(--accent-text)'
                      : 'var(--text-primary)',
                  fontWeight: viewPly === p.white.ply ? 700 : 500,
                }}
              >
                {p.white.san}{p.white.classification && <small className="review-badge">{p.white.classification}</small>}
              </button>
              {p.black ? (
                <button
                  type="button"
                  onClick={() => onSelectPly(p.black.ply)}
                  style={{
                    textAlign: 'left',
                    padding: '0.2rem 0.4rem',
                    borderRadius: 4,
                    border: 'none',
                    cursor: 'pointer',
                    background:
                      viewPly === p.black.ply ? 'var(--accent)' : 'transparent',
                    color:
                      viewPly === p.black.ply
                        ? 'var(--accent-text)'
                        : 'var(--text-primary)',
                    fontWeight: viewPly === p.black.ply ? 700 : 500,
                  }}
                >
                  {p.black.san}{p.black.classification && <small className="review-badge">{p.black.classification}</small>}
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
