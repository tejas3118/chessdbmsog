import Database from 'better-sqlite3';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCourseRemovalRepository } from '../src/repositories/courseRemovalRepository.js';
const args=process.argv.slice(2);
if (args.some(a=>a!=='--confirm') || args.length>1) throw Error('Usage: courses:remove [--confirm]');
const confirm=args.includes('--confirm');
const dbPath=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../data/chess.db');
const db=new Database(dbPath,{fileMustExist:true,readonly:!confirm});
try {
  db.pragma('foreign_keys=ON');
  if (confirm) db.pragma('journal_mode=WAL');
  const repo=createCourseRemovalRepository(db);
  const rows=confirm ? repo.remove() : repo.preview();
  console.log(JSON.stringify(rows,null,2));
  console.log(confirm ? 'Removed '+rows.length+' courses.' : 'Preview only. Use --confirm to remove these courses.');
} finally {db.close();}

