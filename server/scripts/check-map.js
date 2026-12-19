import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const mapPath = path.join(repoRoot, 'docs', 'SYLLABUS_MAP.md');

const lines = fs.readFileSync(mapPath, 'utf8').split(/\r?\n/);
const errors = [];
let checkedRows = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim();
  if (!line.startsWith('|')) continue;
  if (line.startsWith('| Module |') || line.startsWith('|---')) continue;

  const cells = line.split('|').slice(1, -1).map((c) => c.trim());
  if (cells.length < 3) continue;
  checkedRows++;

  const [mod, topic, where] = cells;
  if (!where || /\bTODO\b/i.test(where)) {
    errors.push(`Line ${i + 1} (${mod} / ${topic}): empty or TODO "Where" cell`);
    continue;
  }

  // Check file:/// links and backticked repo-relative paths
  const fileLinks = [...where.matchAll(/file:\/\/\/([^)#\s]+)/g)].map((m) =>
    decodeURIComponent(m[1])
  );
  for (const target of fileLinks) {
    if (!fs.existsSync(target)) {
      errors.push(`Line ${i + 1} (${topic}): missing linked file ${target}`);
    }
  }

  const backtickPaths = [...where.matchAll(/`([^`]+\.(?:md|sql|js))`/g)].map((m) => m[1]);
  for (const rel of backtickPaths) {
    if (rel.includes('*')) continue;
    const candidates = [
      path.join(repoRoot, rel),
      path.join(repoRoot, 'docs', rel),
      path.join(repoRoot, 'server/src/db', rel),
      path.join(repoRoot, 'server/src/db/seeds', rel),
      path.join(repoRoot, 'server/src/db/migrations', rel),
    ];
    if (!candidates.some((p) => fs.existsSync(p))) {
      errors.push(`Line ${i + 1} (${topic}): missing referenced file \`${rel}\``);
    }
  }
}

if (checkedRows === 0) {
  console.error('No syllabus rows found.');
  process.exit(1);
}

if (errors.length > 0) {
  console.error('Syllabus map check FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`Syllabus map OK (${checkedRows} rows verified, 0 TODOs, all referenced files exist).`);
