import { getDb, closeDb } from './connection.js';

const db = await getDb();
const integrity = db.pragma('integrity_check');
const fkViolations = db.pragma('foreign_key_check');

const integrityOk =
  integrity.length === 1 && integrity[0].integrity_check === 'ok';
const fkOk = fkViolations.length === 0;

if (integrityOk && fkOk) {
  console.log('OK');
  closeDb();
} else {
  if (!integrityOk) {
    console.error('Integrity check failed:', integrity);
  }
  if (!fkOk) {
    console.error('Foreign key check failed:', fkViolations);
  }
  closeDb();
  process.exit(1);
}
