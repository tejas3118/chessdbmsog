import { readFileSync } from 'node:fs';
import Database from 'better-sqlite3';
import { expect, test } from 'vitest';

test('profile details migration preserves existing users and adds nullable fields', () => {
  const db = new Database(':memory:');
  try {
    db.exec('CREATE TABLE users (id INTEGER PRIMARY KEY, display_name TEXT NOT NULL)');
    db.prepare('INSERT INTO users (id, display_name) VALUES (?, ?)').run(1, 'Existing');
    db.exec(readFileSync(new URL('../src/db/migrations/012_profile_details.sql', import.meta.url), 'utf8'));
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(1);
    expect(user.display_name).toBe('Existing');
    for (const field of ['first_name', 'last_name', 'location', 'language', 'content_language', 'timezone', 'otb_type', 'otb_rating', 'about_me']) {
      expect(user[field]).toBeNull();
    }
  } finally {
    db.close();
  }
});
