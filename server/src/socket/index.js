import { Server } from 'socket.io';
import { env } from '../config/env.js';

function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function attachSocketServer(httpServer, { authService, gameService, notificationService = null, clubService = null }) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    },
  });

  gameService.setIo(io);
  if (notificationService) {
    notificationService.setIo(io);
  }
  if (clubService) {
    clubService.setIo(io);
  }

  io.use((socket, next) => {
    const cookies = parseCookies(socket.handshake.headers?.cookie || '');
    const token = cookies.sid;
    const session = authService.authenticateToken(token);
    if (!session) {
      return next(new Error('UNAUTHORIZED'));
    }
    socket.user = session.user;
    return next();
  });

  io.on('connection', (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);
    gameService.handleSocketConnect(userId);

    const wrap = (handler) => (payload, ack) => {
      try {
        const result = handler(payload || {});
        if (typeof ack === 'function') ack({ ok: true, data: result });
      } catch (err) {
        const error = {
          code: err.code || 'INTERNAL_ERROR',
          message: err.message || 'Operation failed.',
        };
        socket.emit('game:error', { error });
        if (typeof ack === 'function') ack({ ok: false, error });
      }
    };

    socket.on(
      'queue:join',
      wrap((p) => gameService.joinQueue({ userId, ...p }))
    );

    socket.on(
      'queue:leave',
      wrap(() => {
        gameService.leaveQueue(userId);
        return { ok: true };
      })
    );

    socket.on(
      'game:move',
      wrap((p) => gameService.makeMove({ userId, ...p }))
    );

    socket.on(
      'game:abort',
      wrap((p) => gameService.abortGame({ userId, gameId: p.gameId }))
    );

    socket.on(
      'game:resign',
      wrap((p) => gameService.resignGame({ userId, gameId: p.gameId }))
    );

    socket.on(
      'draw:offer',
      wrap((p) => gameService.offerDraw({ userId, gameId: p.gameId }))
    );

    socket.on(
      'club:join',
      wrap((p) => {
        const clubId = Number(p.clubId);
        if (!clubService || !clubService.isMember(clubId, userId)) {
          throw new Error('Only club members can join club chat.');
        }
        socket.join(`club:${clubId}`);
        return { joined: true, clubId };
      })
    );

    socket.on(
      'club:leave',
      wrap((p) => {
        const clubId = Number(p.clubId);
        socket.leave(`club:${clubId}`);
        return { left: true, clubId };
      })
    );

    socket.on(
      'draw:accept',
      wrap((p) => gameService.acceptDraw({ userId, gameId: p.gameId }))
    );

    socket.on(
      'draw:decline',
      wrap((p) => gameService.declineDraw({ userId, gameId: p.gameId }))
    );

    socket.on(
      'rematch:offer',
      wrap((p) => gameService.offerRematch({ userId, gameId: p.gameId }))
    );

    socket.on(
      'rematch:accept',
      wrap((p) => gameService.acceptRematch({ userId, gameId: p.gameId }))
    );

    socket.on('disconnect', () => {
      gameService.handleSocketDisconnect(userId);
    });
  });

  return io;
}
