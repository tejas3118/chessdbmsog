import { getDb, closeDb } from '../src/db/connection.js';
import { runMigrations } from '../src/db/migrate.js';
import { synthesizeSpeech } from '../src/services/ttsService.js';

const db = await getDb();
runMigrations(db);

const coaches = db.prepare('SELECT id, name, voice_id, intro_quote FROM coaches').all();
const lines = db
  .prepare(
    `SELECT cl.text, COALESCE(c.voice_id, 'af_heart') AS voice_id
     FROM coach_lines cl
     LEFT JOIN coaches c ON c.id = cl.coach_id`
  )
  .all();

let count = 0;
for (const c of coaches) {
  await synthesizeSpeech({ text: c.intro_quote, voiceId: c.voice_id || 'af_heart' });
  count++;
}
for (const l of lines) {
  await synthesizeSpeech({ text: l.text, voiceId: l.voice_id || 'af_heart' });
  count++;
}

console.log(`Generated/cached ${count} coach audio files.`);
closeDb();
