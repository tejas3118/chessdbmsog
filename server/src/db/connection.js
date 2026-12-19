import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

let instance = null;

export function openConnection(dbPath) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  return db;
}

export async function getDb() {
  if (!instance) {
    const { env } = await import('../config/env.js');
    instance = openConnection(env.DB_PATH);
  }
  return instance;
}

export function closeDb() {
  if (instance) {
    instance.close();
    instance = null;
  }
}
