import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { runMigrations } from '../src/db/migrate.js';
const source=path.resolve(process.argv[2] || '');
const target=path.resolve(process.argv[3] || '');
if (!process.argv[2] || !process.argv[3] || source===target || fs.existsSync(target)) throw Error('Provide an existing source and a new copy path.');
const original=new Database(source,{readonly:true,fileMustExist:true});
try { await original.backup(target); } finally { original.close(); }
const db=new Database(target,{fileMustExist:true});
db.pragma('foreign_keys=ON'); db.pragma('journal_mode=WAL');
try {
  const sql=fs.readFileSync(new URL('../src/db/migrations/017_courses.sql',import.meta.url),'utf8');
  const marker=sql.indexOf('CREATE INDEX idx_course_lessons_lesson');
  const end=sql.indexOf(';',marker)+1;
  if(marker<0 || end<=marker) throw Error('Index statement missing');
  db.exec('BEGIN');
  try {
    db.exec(sql.slice(0,marker));
    const plan=()=>db.prepare('EXPLAIN QUERY PLAN SELECT course_id FROM course_lessons WHERE lesson_id=?').all(1);
    console.log('Before index:',JSON.stringify(plan()));
    db.exec(sql.slice(marker,end));
    console.log('After index:',JSON.stringify(plan()));
  } finally { db.exec('ROLLBACK'); }
  console.log('Applied on copy:',runMigrations(db));
  console.log('Copy:',target);
} finally { db.close(); }

