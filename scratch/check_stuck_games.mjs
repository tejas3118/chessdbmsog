import { getDb } from '../server/src/db/connection.js';

const db = await getDb();
const rows = db.prepare(`
  SELECT g.id, g.status, g.bot_id, g.white_user_id, g.black_user_id,
         g.white_time_ms, g.black_time_ms, g.last_move_at, g.started_at,
         (SELECT COUNT(*) FROM moves gm WHERE gm.game_id = g.id) AS move_count
  FROM games g
  WHERE g.status IN ('waiting', 'active')
`).all();
console.log(JSON.stringify(rows, null, 2));
