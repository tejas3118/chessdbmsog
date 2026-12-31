ALTER TABLE games ADD COLUMN variant TEXT NOT NULL DEFAULT 'standard'
  CHECK (variant IN ('standard', 'king_of_the_hill'));
ALTER TABLE games ADD COLUMN variant_termination TEXT
  CHECK (variant_termination IS NULL OR variant_termination = 'king_of_the_hill');
