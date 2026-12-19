CREATE TABLE tournaments (
  id INTEGER PRIMARY KEY,
  title TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('round_robin', 'arena')),
  time_control_id INTEGER NOT NULL REFERENCES time_controls(id),
  is_rated INTEGER NOT NULL DEFAULT 1,
  rating_min INTEGER,
  rating_max INTEGER,
  max_players INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'in_progress', 'completed')),
  start_at TEXT NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id)
);

CREATE TABLE tournament_players (
  tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  score REAL NOT NULL DEFAULT 0,
  tie_break REAL NOT NULL DEFAULT 0,
  final_rank INTEGER,
  withdrawn INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tournament_id, user_id)
);

CREATE TABLE tournament_games (
  game_id INTEGER PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,
  tournament_id INTEGER NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  round INTEGER NOT NULL,
  white_user_id INTEGER NOT NULL,
  black_user_id INTEGER NOT NULL,
  FOREIGN KEY (tournament_id, white_user_id)
    REFERENCES tournament_players(tournament_id, user_id),
  FOREIGN KEY (tournament_id, black_user_id)
    REFERENCES tournament_players(tournament_id, user_id)
);

CREATE TABLE reports (
  id INTEGER PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id),
  reported_id INTEGER NOT NULL REFERENCES users(id),
  game_id INTEGER REFERENCES games(id) ON DELETE SET NULL,
  reason TEXT NOT NULL CHECK (reason IN ('cheating', 'abuse', 'spam', 'other')),
  details TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'reviewed', 'actioned', 'dismissed')),
  reviewed_by INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  reviewed_at TEXT
);
