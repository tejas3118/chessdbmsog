import fs from 'node:fs';
import { env } from '../config/env.js';
import { getDb, closeDb } from './connection.js';
import { runMigrations } from './migrate.js';
import { runSeed } from './seed.js';

closeDb();

for (const suffix of ['', '-wal', '-shm']) {
  const target = `${env.DB_PATH}${suffix}`;
  if (fs.existsSync(target)) {
    fs.unlinkSync(target);
  }
}

const db = await getDb();
const applied = runMigrations(db);
console.log(`Applied migrations: ${applied.join(', ')}`);
runSeed();
closeDb();
