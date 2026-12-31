ALTER TABLE games RENAME COLUMN variant TO previous_variant;
ALTER TABLE games ADD COLUMN variant TEXT NOT NULL DEFAULT 'standard'
  CHECK (variant IN ('standard', 'king_of_the_hill', 'three_check', 'chess960'));
UPDATE games SET variant = previous_variant;
ALTER TABLE games DROP COLUMN previous_variant;
