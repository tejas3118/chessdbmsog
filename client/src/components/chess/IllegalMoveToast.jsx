import { useEffect, useRef, useState } from 'react';
import { subscribeIllegalMove } from '../../utils/illegalMove.js';

export function IllegalMoveToast({ durationMs = 2000 }) {
  const [message, setMessage] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeIllegalMove((msg) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setMessage(msg);
      timerRef.current = setTimeout(() => {
        setMessage('');
        timerRef.current = null;
      }, durationMs);
    });
    return () => {
      unsubscribe();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [durationMs]);

  if (!message) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      style={{
        position: 'fixed',
        top: '1rem',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 100,
        pointerEvents: 'none',
        background: 'var(--bg-surface)',
        color: '#ffb8ae',
        border: '1px solid var(--danger)',
        borderRadius: 999,
        padding: '0.45rem 1.05rem',
        fontSize: '0.9rem',
        fontWeight: 700,
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
        whiteSpace: 'nowrap',
        maxWidth: 'calc(100vw - 2rem)',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      {message}
    </div>
  );
}
