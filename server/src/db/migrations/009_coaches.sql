CREATE TABLE IF NOT EXISTS coaches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL,
  specialty TEXT NOT NULL,
  intro_quote TEXT NOT NULL,
  voice_pitch REAL NOT NULL DEFAULT 1.0,
  voice_rate REAL NOT NULL DEFAULT 1.0,
  avatar_color TEXT NOT NULL DEFAULT '#4a7c59'
);

INSERT OR IGNORE INTO coaches (id, slug, name, tagline, specialty, intro_quote, voice_pitch, voice_rate, avatar_color) VALUES
  (1, 'pip', 'Pip', 'Patient teacher', 'Basics', 'Hi! I am Pip. Let us take our time and master the fundamentals together.', 1.05, 0.92, '#4a7c59'),
  (2, 'rohan', 'Rohan', 'Loud hype & jokes', 'Tactics', 'BOOM! Rohan in the building! Ready to spot wild tactics and have a blast?', 1.15, 1.12, '#c05621'),
  (3, 'tara', 'Tara', 'Bold attacker', 'Attacking', 'I am Tara. Forget passive play—let us launch a fearless attack on the king!', 1.1, 1.04, '#b83280'),
  (4, 'nyx', 'Nyx', 'Sweet but sly', 'Traps', 'Careful now... I am Nyx, and I love setting clever traps when nobody is looking.', 1.2, 0.98, '#6b46c1'),
  (5, 'viktor', 'Viktor', 'Calm strategist', 'Endgames', 'Viktor here. Stay calm, calculate cleanly, and convert every endgame.', 0.85, 0.9, '#2b6cb0'),
  (6, 'professor-iyer', 'Professor Iyer', 'Formal scholar', 'Openings', 'Greetings. I am Professor Iyer. Sound opening principles will guide our study.', 0.9, 0.94, '#2c7a7b'),
  (7, 'meera', 'Meera', 'Warm & encouraging', 'Confidence', 'You have got this! I am Meera, and every game is a chance to grow.', 1.08, 0.96, '#d69e2e'),
  (8, 'kabir', 'Kabir', 'Strict drill sergeant', 'Defence', 'Attention! I am Kabir. Tighten your defence and leave zero weaknesses!', 0.8, 1.05, '#9b2c2c');

ALTER TABLE user_preferences ADD COLUMN coach_id INTEGER REFERENCES coaches(id);
ALTER TABLE user_preferences ADD COLUMN coach_voice INTEGER NOT NULL DEFAULT 1;
ALTER TABLE user_preferences ADD COLUMN coach_autosave INTEGER NOT NULL DEFAULT 1;
