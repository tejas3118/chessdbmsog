import { useEffect } from 'react';
import { connectSocket, getSocket } from '../api/socket.js';

export function useGameSocket(handlers = {}) {
  useEffect(() => {
    const socket = connectSocket();
    const entries = Object.entries(handlers).filter(([, fn]) => typeof fn === 'function');

    for (const [event, fn] of entries) {
      socket.on(event, fn);
    }

    return () => {
      const s = getSocket();
      for (const [event, fn] of entries) {
        s.off(event, fn);
      }
    };
  }, [handlers]);

  return getSocket();
}
