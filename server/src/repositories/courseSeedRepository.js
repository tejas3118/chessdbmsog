export function createCourseSeedRepository(db) {
  const course=db.prepare(`INSERT INTO courses(source_key,title,author,description,level,category,language,thumbnail_url)
    VALUES (@key,@title,@author,@description,@level,@category,@language,@thumbnail)
    ON CONFLICT(source_key) DO UPDATE SET title=CASE WHEN courses.title=@fallbackTitle AND @useYoutubeTitle=1 THEN excluded.title ELSE courses.title END,
    author=CASE WHEN courses.author='YouTube' THEN excluded.author ELSE courses.author END,
    thumbnail_url=CASE WHEN courses.thumbnail_url='/course-placeholder.svg' THEN excluded.thumbnail_url ELSE courses.thumbnail_url END`);
  const courseId=db.prepare('SELECT id FROM courses WHERE source_key=?');
  const lesson=db.prepare(`INSERT OR IGNORE INTO lessons(title,description,level,category,playlist_id,position) VALUES (@title,'',@level,@category,@id,@position)`);
  const lessonId=db.prepare('SELECT id FROM lessons WHERE playlist_id=?');
  const linked=db.prepare('SELECT 1 FROM course_lessons WHERE course_id=? AND lesson_id=?');
  const next=db.prepare('SELECT COALESCE(MAX(position),0)+1 AS n FROM course_lessons WHERE course_id=?');
  const link=db.prepare('INSERT INTO course_lessons(course_id,lesson_id,position) VALUES (?,?,?)');
  return db.transaction((rows) => {
    for (const row of rows) {
      course.run({ ...row,fallbackTitle:row.fallbackTitle ?? row.title,useYoutubeTitle:row.useYoutubeTitle ?? 0 });
      const cid=courseId.get(row.key).id;
      for (const [i,item] of row.items.entries()) {
        lesson.run({ title:item.title,level:row.level.toLowerCase(),category:row.category.toLowerCase(),id:item.id,position:i+1 });
        const lid=lessonId.get(item.id).id;
        if (!linked.get(cid,lid)) link.run(cid,lid,next.get(cid).n);
      }
    }
  });
}

