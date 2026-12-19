const REASON_LABELS = {
  checkmate: 'Checkmate',
  stalemate: 'Stalemate',
  threefold_repetition: 'Threefold Repetition',
  insufficient_material: 'Insufficient Material',
  draw: 'Draw',
  resignation: 'Resignation',
  timeout: 'Timeout',
};

export function GameOverModal({ gameOver, onNewGame, onClose }) {
  if (!gameOver) return null;

  const title =
    gameOver.result === '1-0'
      ? 'White Wins'
      : gameOver.result === '0-1'
      ? 'Black Wins'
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
      <div className="card" style={{ maxWidth: 360, width: '100%', textAlign: 'center' }}>
        <h2 style={{ marginTop: 0 }}>{title}</h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem' }}>
          {gameOver.result} · {REASON_LABELS[gameOver.reason] || gameOver.reason}
        </p>
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'center', marginTop: '1rem' }}>
          <button type="button" className="btn btn-primary" onClick={onNewGame}>
            New Game
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Review Board
          </button>
        </div>
      </div>
    </div>
  );
}
