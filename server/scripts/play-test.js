import { io } from 'socket.io-client';
import { env } from '../src/config/env.js';

const BASE_URL = `http://localhost:${env.PORT}`;

async function loginUser(username, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernameOrEmail: username, password }),
  });
  if (!res.ok) {
    throw new Error(`Login failed for ${username}: ${res.status}`);
  }
  const setCookie = res.headers.get('set-cookie') || '';
  const sidMatch = setCookie.match(/sid=([^;]+)/);
  if (!sidMatch) throw new Error(`No sid cookie for ${username}`);
  const data = await res.json();
  return { user: data.user, cookie: `sid=${sidMatch[1]}` };
}

function connectSocket(cookie, label) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE_URL, {
      extraHeaders: { cookie },
      transports: ['websocket'],
    });
    socket.on('connect', () => {
      console.log(`[${label}] socket connected (${socket.id})`);
      resolve(socket);
    });
    socket.on('connect_error', (err) => reject(err));
  });
}

function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    socket.emit(event, payload, (res) => {
      if (!res?.ok) reject(new Error(res?.error?.message || `${event} failed`));
      else resolve(res.data);
    });
  });
}

const alice = await loginUser('alice', 'Password123!');
const bob = await loginUser('bob', 'Password123!');

const sAlice = await connectSocket(alice.cookie, 'alice');
const sBob = await connectSocket(bob.cookie, 'bob');

const gameStartPromise = new Promise((resolve) => {
  sAlice.once('game:start', (data) => {
    console.log('[event] game:start ->', {
      gameId: data.gameId,
      whiteUserId: data.whiteUserId,
      blackUserId: data.blackUserId,
    });
    resolve(data);
  });
});

const gameOverPromise = new Promise((resolve) => {
  sAlice.once('game:over', (data) => {
    console.log('[event] game:over ->', data);
    resolve(data);
  });
});

sAlice.on('game:move', (m) => {
  console.log(`[event] game:move -> ply=${m.ply} san=${m.san}`);
});

// Create rated 5|0 challenge as Alice, accept as Bob
const chRes = await fetch(`${BASE_URL}/api/challenges`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', cookie: alice.cookie },
  body: JSON.stringify({ base: 300, increment: 0, is_rated: true }),
});
const { challenge } = await chRes.json();

await fetch(`${BASE_URL}/api/challenges/${challenge.id}/accept`, {
  method: 'POST',
  headers: { cookie: bob.cookie },
});

const startData = await gameStartPromise;
const whiteSocket = startData.whiteUserId === alice.user.id ? sAlice : sBob;
const blackSocket = startData.blackUserId === alice.user.id ? sAlice : sBob;

// Fool's Mate: 1. f3 e5 2. g4 Qh4#
await emitAck(whiteSocket, 'game:move', { gameId: startData.gameId, from: 'f2', to: 'f3' });
await emitAck(blackSocket, 'game:move', { gameId: startData.gameId, from: 'e7', to: 'e5' });
await emitAck(whiteSocket, 'game:move', { gameId: startData.gameId, from: 'g2', to: 'g4' });
await emitAck(blackSocket, 'game:move', { gameId: startData.gameId, from: 'd8', to: 'h4' });

await gameOverPromise;

sAlice.disconnect();
sBob.disconnect();
process.exit(0);
