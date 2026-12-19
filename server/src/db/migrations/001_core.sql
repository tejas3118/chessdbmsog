CREATE TABLE users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  country_code TEXT,
  bio TEXT,
  title TEXT CHECK (title IN ('GM', 'IM', 'FM', 'NM', 'WGM', 'WIM')),
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')),
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'closed', 'banned')),
  streak_days INTEGER NOT NULL DEFAULT 0,
  profile_views INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_online_at TEXT
);

CREATE TABLE staff_profiles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  permissions TEXT NOT NULL,
  assigned_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE sessions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  device_info TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE TABLE user_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  board_theme TEXT NOT NULL DEFAULT 'green',
  piece_set TEXT NOT NULL DEFAULT 'neo',
  coordinates TEXT NOT NULL DEFAULT 'inside' CHECK (coordinates IN ('none', 'inside', 'outside')),
  piece_notation TEXT NOT NULL DEFAULT 'text' CHECK (piece_notation IN ('text', 'figurine')),
  animation_speed TEXT NOT NULL DEFAULT 'medium',
  sound_theme TEXT NOT NULL DEFAULT 'default',
  show_legal_moves INTEGER NOT NULL DEFAULT 1,
  highlight_last_move INTEGER NOT NULL DEFAULT 1,
  play_sounds INTEGER NOT NULL DEFAULT 1,
  white_always_on_bottom INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE time_controls (
  id INTEGER PRIMARY KEY,
  label TEXT NOT NULL,
  time_class TEXT NOT NULL CHECK (time_class IN ('bullet', 'blitz', 'rapid')),
  base_seconds INTEGER NOT NULL,
  increment_seconds INTEGER NOT NULL,
  UNIQUE (base_seconds, increment_seconds)
);

CREATE TABLE ratings (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('bullet', 'blitz', 'rapid', 'puzzle')),
  rating INTEGER NOT NULL DEFAULT 1200,
  rating_deviation REAL NOT NULL DEFAULT 350,
  version INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, category)
);

CREATE TABLE bot_categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE bots (
  id INTEGER PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES bot_categories(id),
  name TEXT NOT NULL UNIQUE,
  elo INTEGER NOT NULL,
  personality_quote TEXT
);

CREATE TABLE games (
  id INTEGER PRIMARY KEY,
  white_user_id INTEGER REFERENCES users(id),
  black_user_id INTEGER REFERENCES users(id),
  bot_id INTEGER REFERENCES bots(id),
  time_control_id INTEGER NOT NULL REFERENCES time_controls(id),
  is_rated INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'finished', 'aborted')),
  result TEXT CHECK (result IN ('1-0', '0-1', '1/2-1/2')),
  termination TEXT CHECK (
    termination IN (
      'checkmate',
      'resignation',
      'timeout',
      'stalemate',
      'draw_agreement',
      'insufficient_material',
      'threefold_repetition',
      'fifty_move',
      'abandonment',
      'aborted'
    )
  ),
  initial_fen TEXT NOT NULL,
  current_fen TEXT NOT NULL,
  pgn TEXT NOT NULL DEFAULT '',
  white_time_ms INTEGER NOT NULL,
  black_time_ms INTEGER NOT NULL,
  last_move_at TEXT NOT NULL DEFAULT (datetime('now')),
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at TEXT,
  version INTEGER NOT NULL DEFAULT 0,
  CHECK (
    (
      bot_id IS NULL
      AND white_user_id IS NOT NULL
      AND black_user_id IS NOT NULL
      AND white_user_id <> black_user_id
    )
    OR (
      bot_id IS NOT NULL
      AND (
        (white_user_id IS NULL AND black_user_id IS NOT NULL)
        OR (white_user_id IS NOT NULL AND black_user_id IS NULL)
      )
      AND is_rated = 0
    )
  ),
  CHECK (
    (
      status = 'finished'
      AND result IS NOT NULL
      AND termination IS NOT NULL
      AND ended_at IS NOT NULL
    )
    OR (
      status <> 'finished'
      AND result IS NULL
    )
  )
);

CREATE TABLE rating_history (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('bullet', 'blitz', 'rapid', 'puzzle')),
  rating_before INTEGER NOT NULL,
  rating_after INTEGER NOT NULL,
  game_id INTEGER REFERENCES games(id) ON DELETE SET NULL,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE moves (
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  ply INTEGER NOT NULL,
  san TEXT NOT NULL,
  uci TEXT NOT NULL,
  fen_after TEXT NOT NULL,
  time_spent_ms INTEGER NOT NULL,
  classification TEXT CHECK (
    classification IN (
      'brilliant',
      'great',
      'tricky',
      'book',
      'best',
      'excellent',
      'good',
      'inaccuracy',
      'mistake',
      'miss',
      'blunder'
    )
  ),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (game_id, ply)
);

CREATE TABLE game_reviews (
  game_id INTEGER PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,
  white_accuracy REAL NOT NULL,
  black_accuracy REAL NOT NULL,
  eval_series TEXT NOT NULL CHECK (json_valid(eval_series)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE game_challenges (
  id INTEGER PRIMARY KEY,
  creator_id INTEGER NOT NULL REFERENCES users(id),
  target_user_id INTEGER REFERENCES users(id),
  time_control_id INTEGER NOT NULL REFERENCES time_controls(id),
  is_rated INTEGER NOT NULL DEFAULT 1,
  color_preference TEXT NOT NULL DEFAULT 'random' CHECK (color_preference IN ('white', 'black', 'random')),
  rating_min INTEGER,
  rating_max INTEGER,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'accepted', 'cancelled', 'expired')),
  link_token TEXT UNIQUE,
  game_id INTEGER REFERENCES games(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

CREATE TABLE awards (
  id INTEGER PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE user_awards (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  award_id INTEGER NOT NULL REFERENCES awards(id) ON DELETE CASCADE,
  earned_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, award_id)
);

CREATE TRIGGER trg_users_after_insert
AFTER INSERT ON users
BEGIN
  INSERT INTO ratings (user_id, category) VALUES (NEW.id, 'bullet');
  INSERT INTO ratings (user_id, category) VALUES (NEW.id, 'blitz');
  INSERT INTO ratings (user_id, category) VALUES (NEW.id, 'rapid');
  INSERT INTO ratings (user_id, category) VALUES (NEW.id, 'puzzle');
  INSERT INTO user_preferences (user_id) VALUES (NEW.id);
END;

CREATE TRIGGER trg_moves_before_insert
BEFORE INSERT ON moves
BEGIN
  SELECT RAISE(ABORT, 'Cannot insert move into non-active game')
  WHERE (SELECT status FROM games WHERE id = NEW.game_id) <> 'active';
END;

CREATE VIEW v_user_game_stats AS
SELECT
  u.id AS user_id,
  tc.time_class,
  SUM(
    CASE
      WHEN (g.white_user_id = u.id AND g.result = '1-0')
        OR (g.black_user_id = u.id AND g.result = '0-1')
      THEN 1 ELSE 0
    END
  ) AS wins,
  SUM(CASE WHEN g.result = '1/2-1/2' THEN 1 ELSE 0 END) AS draws,
  SUM(
    CASE
      WHEN (g.white_user_id = u.id AND g.result = '0-1')
        OR (g.black_user_id = u.id AND g.result = '1-0')
      THEN 1 ELSE 0
    END
  ) AS losses,
  COUNT(*) AS total
FROM users u
JOIN games g ON g.white_user_id = u.id OR g.black_user_id = u.id
JOIN time_controls tc ON tc.id = g.time_control_id
WHERE g.status = 'finished'
GROUP BY u.id, tc.time_class;

CREATE VIEW v_leaderboard AS
SELECT
  r.category,
  r.user_id,
  u.username,
  u.display_name,
  u.title,
  r.rating,
  RANK() OVER (PARTITION BY r.category ORDER BY r.rating DESC) AS rank
FROM ratings r
JOIN users u ON u.id = r.user_id
WHERE u.account_status = 'active';

CREATE INDEX idx_games_white_started ON games(white_user_id, started_at DESC);
CREATE INDEX idx_games_black_started ON games(black_user_id, started_at DESC);
CREATE INDEX idx_games_status ON games(status);
CREATE INDEX idx_ratings_cat_rating ON ratings(category, rating DESC);
CREATE INDEX idx_challenges_open ON game_challenges(status, time_control_id, is_rated);
CREATE INDEX idx_sessions_user ON sessions(user_id);
