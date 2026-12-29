CREATE TABLE IF NOT EXISTS puzzle_seen (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  puzzle_id TEXT NOT NULL REFERENCES puzzles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  result TEXT,
  seen_date TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, puzzle_id)
);
