const titles=['Chess Basics','Beginner Step by Step','Openings','Beginner to Chess Master'];
export function createCourseRemovalRepository(db) {
  const courses=db.prepare('SELECT id,title,language FROM courses WHERE language=? AND title IN (?,?,?,?) ORDER BY id');
  const enrollments=db.prepare('SELECT * FROM enrollments WHERE course_id=? ORDER BY user_id');
  const reviews=db.prepare('SELECT * FROM course_reviews WHERE course_id=? ORDER BY user_id');
  const removeReviews=db.prepare('DELETE FROM course_reviews WHERE course_id=?');
  const removeEnrollments=db.prepare('DELETE FROM enrollments WHERE course_id=?');
  const removeLinks=db.prepare('DELETE FROM course_lessons WHERE course_id=?');
  const removeCourse=db.prepare('DELETE FROM courses WHERE id=? AND language=? AND title=?');
  function preview() {
    return courses.all('Hindi',...titles).map(course=>({
      ...course,enrollments:enrollments.all(course.id),reviews:reviews.all(course.id)
    }));
  }
  const remove=db.transaction(()=>{
    const rows=preview();
    if (!rows.length) return rows;
    const expected=new Map([[1,'Chess Basics'],[2,'Beginner Step by Step'],[6,'Openings'],[10,'Beginner to Chess Master']]);
    if (rows.length!==expected.size || rows.some(c=>expected.get(c.id)!==c.title || c.language!=='Hindi' || c.enrollments.length || c.reviews.length))
      throw Error('Approved course preview changed; review before removal.');
    for (const c of rows) {
      removeReviews.run(c.id); removeEnrollments.run(c.id); removeLinks.run(c.id);
      removeCourse.run(c.id,c.language,c.title);
    }
    return rows;
  });
  return {preview,remove};
}

