import http from 'node:http';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDb, getDb } from './db/connection.js';
import { runMigrations } from './db/migrate.js';
import { attachSocketServer } from './socket/index.js';

const db = await getDb();
runMigrations(db);

const app = createApp({ db });
const httpServer = http.createServer(app);
const { authService, gameService, notificationService, clubService } = app.locals.services;

attachSocketServer(httpServer, { authService, gameService, notificationService, clubService });
const recovery = gameService.bootRecovery();
if (recovery.aborted > 0 || recovery.restored > 0) {
  console.log(
    `Boot recovery: aborted=${recovery.aborted}, restored=${recovery.restored}`
  );
}

httpServer.listen(env.PORT, () => {
  console.log(`ChessDB API + Socket.IO listening on http://localhost:${env.PORT}`);
});

function shutdown() {
  gameService.cleanupTimers();
  httpServer.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
