import { AppError } from '../utils/errors.js';
export function createCourseService({ db, repo, notificationRepo }) {
  function requireCourse(id) {
    const course = repo.find(id);
    if (!course) throw new AppError(404,'NOT_FOUND','Course not found.');
    return course;
  }
  function requireEnrollment(userId,id) {
    requireCourse(id);
    if (!repo.isEnrolled(userId,id)) throw new AppError(400,'ENROLLMENT_REQUIRED','Enroll in this course first.');
  }
  const enroll = db.transaction((userId,id) => {
    const course = requireCourse(id);
    if (repo.enroll(userId,id)) notificationRepo.create({ userId,type:'course_enrolled',payload:{ courseId:id,title:course.title } });
  });
  return {
    list(userId,filters) { return repo.list(userId,...filters); },
    detail(id,userId) { requireCourse(id); return repo.detail(id,userId); },
    enroll(userId,id) { enroll(userId,id); },
    complete(userId,id,lessonId) {
      requireEnrollment(userId,id);
      if (!repo.complete(userId,id,lessonId)) throw new AppError(404,'NOT_FOUND','Lesson not found in course.');
    },
    review(userId,id,rating,body) { requireEnrollment(userId,id); repo.review(userId,id,rating,body); }
  };
}

