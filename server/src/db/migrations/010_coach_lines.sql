CREATE TABLE IF NOT EXISTS coach_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  coach_id INTEGER REFERENCES coaches(id) ON DELETE CASCADE,
  event TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('beginner', 'intermediate', 'high')),
  text TEXT NOT NULL
);

INSERT OR IGNORE INTO coach_lines (id, coach_id, event, level, text) VALUES
  (1, NULL, 'start', 'beginner', 'Take your time! Look for safe squares and develop your pieces.'),
  (2, NULL, 'start', 'beginner', 'Control the center and keep your king safe. You have got this!'),
  (3, NULL, 'start', 'intermediate', 'Let us aim for active piece play and solid pawn structure.'),
  (4, NULL, 'start', 'intermediate', 'Watch for tactical motifs right from the opening.'),
  (5, NULL, 'start', 'high', 'Sharp focus. Every tempo matters.'),
  (6, NULL, 'start', 'high', 'Play the board, not the clock. Let us begin.'),

  (7, NULL, 'good', 'beginner', 'Nice move! That improves your position.'),
  (8, NULL, 'good', 'beginner', 'Solid choice—your pieces are working together.'),
  (9, NULL, 'good', 'intermediate', 'Good practical move. Keep up the pressure.'),
  (10, NULL, 'good', 'intermediate', 'Clean development. Look for your next target.'),
  (11, NULL, 'good', 'high', 'Accurate.'),
  (12, NULL, 'good', 'high', 'Sound.'),

  (13, NULL, 'great', 'beginner', 'Awesome! That was a really strong move!'),
  (14, NULL, 'great', 'beginner', 'Great eye! You spotted a wonderful idea.'),
  (15, NULL, 'great', 'intermediate', 'Excellent find! That puts real pressure on the position.'),
  (16, NULL, 'great', 'intermediate', 'Strong move—you seized the initiative.'),
  (17, NULL, 'great', 'high', 'Crisp calculation.'),
  (18, NULL, 'great', 'high', 'Top-tier move.'),

  (19, NULL, 'mistake', 'beginner', 'Careful! Double-check if any of your pieces are undefended.'),
  (20, NULL, 'mistake', 'beginner', 'Not bad, though there was a safer square available.'),
  (21, NULL, 'mistake', 'intermediate', 'A slight inaccuracy—watch your opponent''s counterplay.'),
  (22, NULL, 'mistake', 'intermediate', 'Look closer at the tactics before committing.'),
  (23, NULL, 'mistake', 'high', 'Inaccuracy. Reassess the weakness.'),
  (24, NULL, 'mistake', 'high', 'Slip. Precision needed.'),

  (25, NULL, 'blunder', 'beginner', 'Oops! That drops material—always check captures first.'),
  (26, NULL, 'blunder', 'beginner', 'Watch out! Your piece is hanging there.'),
  (27, NULL, 'blunder', 'intermediate', 'Ouch, that gives away a big advantage.'),
  (28, NULL, 'blunder', 'intermediate', 'Tactical oversight—slow down on critical turns.'),
  (29, NULL, 'blunder', 'high', 'Blunder. Tactical miss.'),
  (30, NULL, 'blunder', 'high', 'Costly error.'),

  (31, NULL, 'check', 'beginner', 'Check! Look at all ways to block, capture, or move the king.'),
  (32, NULL, 'check', 'beginner', 'Check! Keep an eye on king safety.'),
  (33, NULL, 'check', 'intermediate', 'Check—let us see how the king responds.'),
  (34, NULL, 'check', 'high', 'Check.'),

  (35, NULL, 'capture', 'beginner', 'Nice capture! Always check if the piece is defended.'),
  (36, NULL, 'capture', 'beginner', 'Material traded—count the pieces!'),
  (37, NULL, 'capture', 'intermediate', 'Clean capture. Re-evaluate the open lines.'),
  (38, NULL, 'capture', 'high', 'Captured.'),

  (39, NULL, 'end', 'beginner', 'Great game! Every match teaches us something new.'),
  (40, NULL, 'end', 'beginner', 'Well played! Want to review the key moments?'),
  (41, NULL, 'end', 'intermediate', 'Good game. Check where the evaluation swung.'),
  (42, NULL, 'end', 'high', 'Game complete.');
