export function EvalBar({ whitePct, label, height = 460 }) {
  return (
    <div
      aria-label={`Evaluation ${label}`}
      title={`Eval: ${label}`}
      style={{
        position: 'relative', height, width: 34, borderRadius: 4, overflow: 'hidden',
        border: '1px solid var(--border)', display: 'flex', flexDirection: 'column', background: '#171614',
      }}
    >
      <div style={{ height: `${100 - whitePct}%`, background: '#22211e', transition: 'height 0.25s ease' }} />
      <div style={{ height: `${whitePct}%`, background: '#f3f1ed', transition: 'height 0.25s ease' }} />
      <span data-testid="eval-bar-label" style={{
        position: 'absolute', left: 0, right: 0,
        ...(whitePct >= 50 ? { bottom: 6, color: '#1b1a17' } : { top: 6, color: '#f3f1ed' }),
        fontSize: '0.68rem', fontWeight: 800, textAlign: 'center', pointerEvents: 'none',
      }}>{label}</span>
    </div>
  );
}
