export default function Avatar({ url, name, size = 36, shape = 'circle' }) {
  const letter = (name || '?').trim().charAt(0).toUpperCase() || '?';
  const radius = shape === 'square' ? '8px' : '50%';

  if (url) {
    return (
      <img
        src={url}
        alt={name || 'Avatar'}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          objectFit: 'cover',
          flexShrink: 0,
          border: '1px solid var(--border, #333)',
        }}
      />
    );
  }

  return (
    <div
      aria-label={name || 'Avatar'}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: 'var(--bg-elevated, #2c2b29)',
        border: '1px solid var(--border, #3c3a37)',
        color: 'var(--text-primary, #f0f0f0)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: Math.max(12, Math.round(size * 0.45)),
        flexShrink: 0,
        userSelect: 'none',
      }}
    >
      {letter}
    </div>
  );
}
