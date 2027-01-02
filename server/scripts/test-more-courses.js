import Database from 'better-sqlite3';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCourseRemovalRepository } from '../src/repositories/courseRemovalRepository.js';
import { createCourseSeedRepository } from '../src/repositories/courseSeedRepository.js';
import { parseCourseCsv,prepareCourses,checkYoutube } from '../src/services/courseSeedService.js';
if (!process.argv[2]) throw Error('Provide the pre-removal backup path.');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'chess-more-courses-'));
const target=path.join(dir,'test.db');
const source=new Database(path.resolve(process.argv[2]),{readonly:true,fileMustExist:true});
try { await source.backup(target); } finally {source.close();}
const db=new Database(target,{fileMustExist:true});
db.pragma('foreign_keys=ON'); db.pragma('journal_mode=WAL');
try {
  const count=table=>db.prepare('SELECT COUNT(*) n FROM '+table).get().n;
  const before=[count('lessons'),count('lesson_progress')];
  const removal=createCourseRemovalRepository(db);
  assert.equal(removal.preview().length,4);
  assert.equal(removal.remove().length,4);
  assert.equal(removal.remove().length,0);
  assert.deepEqual([count('lessons'),count('lesson_progress')],before);
  const csv=fs.readFileSync(new URL('../../seed/courses.csv',import.meta.url),'utf8');
  const mock=async url=>({ok:true,status:200,json:async()=>({
    title:'Chess lesson '+url.searchParams.get('url').split('=').pop(),
    author_name:'Test teacher',thumbnail_url:'https://example.com/thumbnail.jpg',language:'en'
  })});
  const rows=parseCourseCsv(csv);
  const {courses,reports}=await prepareCourses(rows,mock);
  assert.equal(rows.length,25);
  assert.equal(courses.length,25);
  assert.ok(reports.every(r=>r.status==='verified'));
  const seed=createCourseSeedRepository(db);
  seed(courses);
  const first=[count('courses'),count('lessons'),count('course_lessons')];
  seed(courses);
  assert.deepEqual([count('courses'),count('lessons'),count('course_lessons')],first);
  assert.equal(first[0],25);
  const url='https://www.youtube.com/watch?v=abcdefghijk';
  assert.equal((await checkYoutube(url,async()=>({ok:false,status:404}))).status,'skipped');
  assert.equal((await checkYoutube(url,async()=>({ok:true,json:async()=>({title:'Chess Hindi',author_name:'A',thumbnail_url:'x'})}))).status,'skipped');
  assert.equal((await checkYoutube(url,async()=>{throw Error('offline');})).status,'unverified');
  assert.deepEqual(db.pragma('foreign_key_check'),[]);
  console.log('Temporary database:',target);
  console.log('Removal twice and seed twice passed. Courses:',first[0]);
} finally {db.close();}

