import { getDb } from '../server/src/db/connection.js';

const db = await getDb();
db.prepare("UPDATE games SET status = 'finished', result = '0-1', termination = 'abandonment', ended_at = CURRENT_TIMESTAMP WHERE id = 58 AND status = 'active'").run();
const rows = db.prepare(`
  SELECT g.id, g.status, g.bot_id, g.white_user_id, g.black_user_id
  FROM games g
  WHERE g.status IN ('waiting', 'active')
`).all();
console.log(JSON.stringify(rows, null, 2));
