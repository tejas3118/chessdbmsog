CREATE TABLE game_variant_results (
  game_id INTEGER PRIMARY KEY REFERENCES games(id) ON DELETE CASCADE,
  termination TEXT NOT NULL CHECK (termination = 'king_of_the_hill')
);
