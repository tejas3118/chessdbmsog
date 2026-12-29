ALTER TABLE puzzles ADD COLUMN game_url TEXT;
ALTER TABLE puzzles ADD COLUMN opening_tags TEXT NOT NULL DEFAULT '[]';

CREATE INDEX IF NOT EXISTS idx_puzzles_popularity ON puzzles(popularity);
CREATE INDEX IF NOT EXISTS idx_puzzle_themes_theme_id ON puzzle_themes(theme_id);
