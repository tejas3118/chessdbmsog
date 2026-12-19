import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function runSeed() {
  console.log('Seed stub: no seeds in Phase 1.');
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  runSeed();
}
