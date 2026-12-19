import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(serverRoot, '.env'), quiet: true });

const PLACEHOLDERS = new Set([
  'change-me-generate-a-long-random-string',
  'changeme',
  'replace-me',
]);

const required = [
  'NODE_ENV',
  'PORT',
  'CLIENT_ORIGIN',
  'DB_PATH',
  'SESSION_SECRET',
  'SESSION_TTL_DAYS',
  'BCRYPT_ROUNDS',
];

for (const key of required) {
  const val = process.env[key];
  if (!val || !val.trim()) {
    console.error(`Missing required environment variable: ${key}`);
    process.exit(1);
  }
  if (PLACEHOLDERS.has(val.trim())) {
    console.error(`Environment variable ${key} is still set to a placeholder value.`);
    process.exit(1);
  }
}

const port = Number(process.env.PORT);
const sessionTtlDays = Number(process.env.SESSION_TTL_DAYS);
const bcryptRounds = Number(process.env.BCRYPT_ROUNDS);

if (!Number.isInteger(port) || port <= 0) {
  console.error('Invalid PORT environment variable.');
  process.exit(1);
}
if (!Number.isInteger(sessionTtlDays) || sessionTtlDays <= 0) {
  console.error('Invalid SESSION_TTL_DAYS environment variable.');
  process.exit(1);
}
if (!Number.isInteger(bcryptRounds) || bcryptRounds < 4) {
  console.error('Invalid BCRYPT_ROUNDS environment variable.');
  process.exit(1);
}

const rawDbPath = process.env.DB_PATH.trim();
const resolvedDbPath = path.isAbsolute(rawDbPath)
  ? rawDbPath
  : path.resolve(serverRoot, rawDbPath);

export const env = Object.freeze({
  NODE_ENV: process.env.NODE_ENV.trim(),
  PORT: port,
  CLIENT_ORIGIN: process.env.CLIENT_ORIGIN.trim(),
  DB_PATH: resolvedDbPath,
  SESSION_SECRET: process.env.SESSION_SECRET,
  SESSION_TTL_DAYS: sessionTtlDays,
  BCRYPT_ROUNDS: bcryptRounds,
});
