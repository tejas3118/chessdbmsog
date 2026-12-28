import { getDb } from '../server/src/db/connection.js';

const db = await getDb();
console.log(JSON.stringify(db.prepare('PRAGMA table_info(club_messages)').all(), null, 2));
