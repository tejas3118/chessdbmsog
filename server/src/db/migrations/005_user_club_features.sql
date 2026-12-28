-- 1. User avatar (users.created_at already serves as join date)
ALTER TABLE users ADD COLUMN avatar_url TEXT;

-- 2. User preferences (play_sounds already exists)
ALTER TABLE user_preferences ADD COLUMN sound_volume INTEGER NOT NULL DEFAULT 80 CHECK (sound_volume BETWEEN 0 AND 100);
ALTER TABLE user_preferences ADD COLUMN allow_premoves INTEGER NOT NULL DEFAULT 1 CHECK (allow_premoves IN (0, 1));
ALTER TABLE user_preferences ADD COLUMN auto_queen INTEGER NOT NULL DEFAULT 0 CHECK (auto_queen IN (0, 1));

-- 3. Club emblem
ALTER TABLE clubs ADD COLUMN emblem_url TEXT;

-- 4. Club chat messages (3NF)
CREATE TABLE club_messages (
  id INTEGER PRIMARY KEY,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (length(trim(body)) BETWEEN 1 AND 500),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_club_messages_club ON club_messages(club_id, id DESC);
