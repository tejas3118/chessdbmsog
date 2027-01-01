import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb,closeDb } from '../src/db/connection.js';
import { createCourseSeedRepository } from '../src/repositories/courseSeedRepository.js';
import { parseCourseCsv,prepareCourses } from '../src/services/courseSeedService.js';
const csv=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../seed/courses.csv');
try {
  const { courses,reports }=await prepareCourses(parseCourseCsv(fs.readFileSync(csv,'utf8')));
  for (const report of reports) console.log(report.status,report.url);
  const db=await getDb();
  createCourseSeedRepository(db)(courses);
  console.log('Imported '+courses.length+' courses.');
} finally { closeDb(); }

