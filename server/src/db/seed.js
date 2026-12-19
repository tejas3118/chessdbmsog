import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, closeDb } from './connection.js';
import { seedReference } from './seeds/seed_reference.js';
import { seedDev } from './seeds/seed_dev.js';

export async function runSeed() {
  const db = await getDb();
  seedReference(db);
  seedDev(db);
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  await runSeed();
  const db = await getDb();
  const tables = db
    .prepare(
      `SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name`
    )
    .all();
  for (const { name } of tables) {
    const { cnt } = db.prepare(`SELECT COUNT(*) AS cnt FROM "${name}"`).get();
    console.log(`${name}: ${cnt}`);
  }
  closeDb();
}
