import { createApp } from './app.js';
import { env } from './config/env.js';
import { closeDb, getDb } from './db/connection.js';
import { runMigrations } from './db/migrate.js';

const db = await getDb();
runMigrations(db);

const app = createApp({ db });
const server = app.listen(env.PORT, () => {
  console.log(`ChessDB API listening on http://localhost:${env.PORT}`);
});

function shutdown() {
  server.close(() => {
    closeDb();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
