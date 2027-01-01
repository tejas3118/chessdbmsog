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
const { authService, emailService, gameService, notificationService, clubService } = app.locals.services;

attachSocketServer(httpServer, { authService, gameService, notificationService, clubService });
const recovery = gameService.bootRecovery();
if (recovery.aborted > 0 || recovery.restored > 0) {
  console.log(
    `Boot recovery: aborted=${recovery.aborted}, restored=${recovery.restored}`
  );
}

httpServer.listen(env.PORT, () => {
  console.log(`ChessDB API + Socket.IO listening on http://localhost:${env.PORT}`);
  if (env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS) {
    emailService
      .verifyConnection()
      .then(() => {
        console.log(`Email OTP: LIVE via ${env.SMTP_HOST}:${env.SMTP_PORT}`);
      })
      .catch((err) => {
        const hint =
          err?.code === 'EAUTH'
            ? ' (use a 16-char Gmail/Yahoo App Password, not your normal password)'
            : '';
        console.error(`Email OTP: SMTP verify failed (${err?.code || 'ERROR'})${hint}`);
      });
  } else if (env.SMTP_HOST) {
    console.log('Email OTP: SMTP_HOST set, waiting for SMTP_USER and SMTP_PASS in server/.env');
  } else {
    console.log('Email OTP: dev console fallback (add SMTP_USER and SMTP_PASS in server/.env for Gmail/Yahoo delivery)');
  }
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
