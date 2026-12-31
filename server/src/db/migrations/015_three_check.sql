ALTER TABLE games RENAME COLUMN variant TO previous_variant;
ALTER TABLE games ADD COLUMN variant TEXT NOT NULL DEFAULT 'standard'
  CHECK (variant IN ('standard', 'king_of_the_hill', 'three_check'));
UPDATE games SET variant = previous_variant;
ALTER TABLE games DROP COLUMN previous_variant;

ALTER TABLE game_variant_results RENAME TO previous_variant_results;
CREATE TABLE game_variant_results (
  game_id INTEGER PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,
  termination TEXT NOT NULL CHECK (termination IN ('king_of_the_hill', 'three_check'))
);
INSERT INTO game_variant_results (game_id, termination)
  SELECT game_id, termination FROM previous_variant_results;
DROP TABLE previous_variant_results;
