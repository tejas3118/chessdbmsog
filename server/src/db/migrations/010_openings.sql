CREATE TABLE IF NOT EXISTS openings (
  id INTEGER PRIMARY KEY,
  eco TEXT NOT NULL,
  family TEXT NOT NULL,
  name TEXT NOT NULL,
  pgn TEXT NOT NULL UNIQUE,
  uci TEXT NOT NULL,
  final_fen TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_openings_family ON openings(family);
CREATE INDEX IF NOT EXISTS idx_openings_eco ON openings(eco);
