CREATE TABLE IF NOT EXISTS puzzle_level_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  level INTEGER NOT NULL,
  puzzle_index INTEGER NOT NULL,
  solved INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, level, puzzle_index)
);

CREATE TABLE IF NOT EXISTS daily_puzzle_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date_str TEXT NOT NULL,
  puzzle_index INTEGER NOT NULL,
  solved INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, date_str, puzzle_index)
);

CREATE TABLE IF NOT EXISTS puzzle_rush_scores (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mode TEXT NOT NULL,
  best_score INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, mode)
);
