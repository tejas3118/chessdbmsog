import { describe,it,expect } from 'vitest';
import Database from 'better-sqlite3';
import { runMigrations } from '../src/db/migrate.js';
import { createCourseRepository } from '../src/repositories/courseRepository.js';
import { createCourseSeedRepository } from '../src/repositories/courseSeedRepository.js';
import { createNotificationRepository } from '../src/repositories/notificationRepository.js';
import { createCourseService } from '../src/services/courseService.js';
import { checkYoutube,prepareCourses,parseCourseCsv } from '../src/services/courseSeedService.js';

function setup() {
  const db=new Database(':memory:');
  db.pragma('foreign_keys=ON'); db.pragma('journal_mode=WAL'); runMigrations(db);
  const user=db.prepare("INSERT INTO users(username,email,password_hash,display_name) VALUES (?,?,?,?)").run('courseuser','course@example.com','hash','Course User');
  const row={key:'test',title:'Chess Test',description:'Basics',level:'Beginner',category:'Basics',language:'English',
    author:'YouTube',thumbnail:'/course-placeholder.svg',items:[{id:'abcdefghijk',title:'Chess lesson'}]};
  const seed=createCourseSeedRepository(db); seed([row]);
  return {db,user:Number(user.lastInsertRowid),row,seed,repo:createCourseRepository(db)};
}
describe('courses',()=>{
  it('enrolls once with notification, tracks progress and filters',()=>{
    const {db,user,repo}=setup();
    try {
      const service=createCourseService({db,repo,notificationRepo:createNotificationRepository(db)});
      const id=repo.list(user)[0].id, lesson=service.detail(id,user).lessons[0].id;
      expect(repo.list(user,'test','Beginner','English')).toHaveLength(1);
      expect(repo.list(user,'test','Advanced','English')).toHaveLength(0);
      expect(()=>service.complete(user,id,lesson)).toThrow();
      service.enroll(user,id); service.enroll(user,id);
      expect(db.prepare('SELECT COUNT(*) n FROM notifications').get().n).toBe(1);
      service.complete(user,id,lesson);
      expect(repo.list(user)[0].percent).toBe(100);
      service.review(user,id,4,'Good'); service.review(user,id,5,'Great');
      expect(repo.list(user)[0].rating).toBe(5);
    } finally { db.close(); }
  });
  it('blocks reviews without enrollment and invalid ratings',()=>{
    const {db,user,repo}=setup();
    try {
      const id=repo.list(user)[0].id;
      expect(()=>db.prepare('INSERT INTO course_reviews(user_id,course_id,rating) VALUES (?,?,?)').run(user,id,4)).toThrow('Course enrollment required');
      repo.enroll(user,id);
      expect(()=>repo.review(user,id,6,'')).toThrow();
    } finally {db.close();}
  });
  it('seeds twice without changing existing lessons and fills missing metadata',()=>{
    const {db,row,seed}=setup();
    try {
      seed([{...row,author:'Author',thumbnail:'https://example.com/image.jpg',items:[{id:'abcdefghijk',title:'Changed'},{id:'abcdefghijl',title:'Second'}]}]);
      seed([row]);
      expect(db.prepare('SELECT COUNT(*) n FROM courses').get().n).toBe(1);
      expect(db.prepare('SELECT COUNT(*) n FROM course_lessons').get().n).toBe(2);
      expect(db.prepare('SELECT title FROM lessons WHERE playlist_id=?').get('abcdefghijk').title).toBe('Chess lesson');
      expect(db.prepare('SELECT author FROM courses').get().author).toBe('Author');
    } finally {db.close();}
  });
  it('checks oEmbed with mocked responses and network failures',async()=>{
    const url='https://www.youtube.com/watch?v=abcdefghijk';
    const ok=async()=>({ok:true,status:200,json:async()=>({title:'Chess basics',author_name:'Teacher',thumbnail_url:'https://example.com/t.jpg'})});
    expect((await checkYoutube(url,ok)).status).toBe('verified');
    expect((await checkYoutube(url,async()=>({ok:false,status:404}))).status).toBe('skipped');
    expect((await checkYoutube(url,async()=>({ok:false,status:403}))).status).toBe('unverified');
    expect((await checkYoutube(url,async()=>{throw Error('offline');})).status).toBe('unverified');
    expect((await checkYoutube(url,async()=>({ok:true,json:async()=>({title:'Cooking soup',author_name:'A',thumbnail_url:'x'})}))).status).toBe('skipped');
    const rows=parseCourseCsv('key,title,links\na,Chess,'+url);
    expect((await prepareCourses(rows,async()=>{throw Error('offline');})).courses[0].author).toBe('YouTube');
  });
});

