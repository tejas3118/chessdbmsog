const REASON_LABELS = {
  checkmate: 'Checkmate',
  stalemate: 'Stalemate',
  threefold_repetition: 'Threefold Repetition',
  insufficient_material: 'Insufficient Material',
  fifty_move: 'Fifty-Move Rule',
  draw: 'Draw',
  draw_agreement: 'Draw by Agreement',
  resignation: 'Resignation',
  timeout: 'Timeout',
  abandonment: 'Abandonment',
  aborted: 'Game Aborted',
};

export function GameOverModal({
  gameOver,
  ratingDelta = null,
  onNewGame,
  onRematch = null,
  onReview = null,
  rematchLabel = 'Rematch',
  onClose,
}) {
  if (!gameOver) return null;

  const title =
    gameOver.result === '1-0'
      ? 'White Wins'
      : gameOver.result === '0-1'
      ? 'Black Wins'
      : gameOver.reason === 'aborted'
      ? 'Game Aborted'
      : 'Draw';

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
      <div className="card" style={{ maxWidth: 380, width: '100%', textAlign: 'center' }}>
        <h2 style={{ marginTop: 0 }}>{title}</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem' }}>
          {gameOver.result ? `${gameOver.result} · ` : ''}
          {REASON_LABELS[gameOver.reason] || gameOver.reason}
        </p>

        {ratingDelta != null && (
          <p
            style={{
              fontWeight: 700,
              color: ratingDelta >= 0 ? 'var(--accent)' : 'var(--danger)',
            }}
          >
            Rating: {ratingDelta >= 0 ? `+${ratingDelta}` : ratingDelta}
          </p>
        )}

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            justifyContent: 'center',
            marginTop: '1rem',
          }}
        >
          {onRematch && (
            <button type="button" className="btn btn-primary" onClick={onRematch}>
              {rematchLabel}
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onNewGame}>
            New Game
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={!onReview}
            onClick={onReview || undefined}
          >
            Review
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Board
          </button>
        </div>
      </div>
    </div>
  );
}
