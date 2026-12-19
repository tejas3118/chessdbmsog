import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io({
      withCredentials: true,
      autoConnect: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 4000,
    });
  }
  return socket;
}

export function connectSocket() {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
  }
  return s;
}

export function disconnectSocket() {
  if (socket && socket.connected) {
    socket.disconnect();
  }
}

export function emitWithAck(event, payload = {}) {
  const s = connectSocket();
  return new Promise((resolve, reject) => {
    s.emit(event, payload, (res) => {
      if (!res?.ok) {
        const err = new Error(res?.error?.message || `${event} failed`);
        err.code = res?.error?.code || 'SOCKET_ERROR';
        reject(err);
      } else {
        resolve(res.data);
      }
    });
  });
}
