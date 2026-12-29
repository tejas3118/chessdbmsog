ALTER TABLE coaches ADD COLUMN voice_id TEXT;

UPDATE coaches SET voice_id = 'af_heart' WHERE slug = 'pip';
UPDATE coaches SET voice_id = 'am_puck' WHERE slug = 'rohan';
UPDATE coaches SET voice_id = 'af_bella' WHERE slug = 'tara';
UPDATE coaches SET voice_id = 'af_nicole' WHERE slug = 'nyx';
UPDATE coaches SET voice_id = 'am_michael' WHERE slug = 'viktor';
UPDATE coaches SET voice_id = 'bm_george' WHERE slug = 'professor-iyer';
UPDATE coaches SET voice_id = 'bf_emma' WHERE slug = 'meera';
UPDATE coaches SET voice_id = 'am_fenrir' WHERE slug = 'kabir';

INSERT INTO coach_lines (coach_id, event, level, text) VALUES
  (1, 'great', 'beginner', 'Wonderful move! Pip is proud of how carefully you checked that.'),
  (1, 'great', 'beginner', 'That was so clean and patient—great job!'),
  (1, 'great', 'beginner', 'Spot on! Taking your time really paid off there.'),
  (1, 'mistake', 'beginner', 'That is okay! Let us check if any piece is unprotected.'),
  (1, 'mistake', 'beginner', 'Small slip—take a breath and look at your king safety.'),
  (1, 'mistake', 'beginner', 'No worries, we learn from every move. Check the threats!'),
  (1, 'blunder', 'beginner', 'Careful! That drops material—always scan captures first.'),
  (1, 'blunder', 'beginner', 'Oops, a piece is hanging there! Let us slow down next turn.'),
  (1, 'blunder', 'beginner', 'Watch out! That square was guarded.'),

  (2, 'great', 'beginner', 'BOOM! What a tactical rocket!'),
  (2, 'great', 'beginner', 'Rohan approves! You just crushed that turn!'),
  (2, 'great', 'beginner', 'Oh! Look at that move—pure fireworks!'),
  (2, 'mistake', 'beginner', 'Whoa, hold up! That left a little gap in your camp.'),
  (2, 'mistake', 'beginner', 'Almost had it! Watch out for sneaky counterattacks.'),
  (2, 'mistake', 'beginner', 'Hype check—make sure your pieces are backed up!'),
  (2, 'blunder', 'beginner', 'Yikes! That piece just walked into a trap!'),
  (2, 'blunder', 'beginner', 'Oof, big material drop! Shake it off and fight back!'),
  (2, 'blunder', 'beginner', 'Alert! Your piece is wide open right there!'),

  (3, 'great', 'intermediate', 'Fearless! That attack is tearing through!'),
  (3, 'great', 'intermediate', 'Bold and accurate—keep pushing forward!'),
  (3, 'great', 'intermediate', 'Now that is attacking chess!'),
  (3, 'mistake', 'intermediate', 'Too hasty—sharpen the calculation before striking.'),
  (3, 'mistake', 'intermediate', 'You lost a tempo there. Keep the initiative!'),
  (3, 'mistake', 'intermediate', 'Watch your flanks while attacking.'),
  (3, 'blunder', 'intermediate', 'Overextended! That drops material.'),
  (3, 'blunder', 'intermediate', 'Reckless! Check their defenders first.'),
  (3, 'blunder', 'intermediate', 'That blunder hands over the attack!'),

  (4, 'great', 'intermediate', 'Sly! They never saw that coming.'),
  (4, 'great', 'intermediate', 'Cleverly played—right into the web.'),
  (4, 'great', 'intermediate', 'Devious and accurate. Well done.'),
  (4, 'mistake', 'intermediate', 'Careful—you tipped your hand a little.'),
  (4, 'mistake', 'intermediate', 'A slight slip; stay sharp.'),
  (4, 'mistake', 'intermediate', 'Watch out, they can wriggle free now.'),
  (4, 'blunder', 'intermediate', 'You walked into their trap instead!'),
  (4, 'blunder', 'intermediate', 'Ouch—that gives away the trick.'),
  (4, 'blunder', 'intermediate', 'A costly oversight in the shadows.'),

  (5, 'great', 'high', 'Clinical. Endgame precision.'),
  (5, 'great', 'high', 'Exact calculation.'),
  (5, 'great', 'high', 'Textbook technique.'),
  (5, 'mistake', 'high', 'Inaccuracy. Reassess the pawn structure.'),
  (5, 'mistake', 'high', 'Slight drift. Stay concrete.'),
  (5, 'mistake', 'high', 'Imprecise. Tighten the plan.'),
  (5, 'blunder', 'high', 'Blunder. Tactical oversight.'),
  (5, 'blunder', 'high', 'Decisive error.'),
  (5, 'blunder', 'high', 'Material lost. Regroup.'),

  (6, 'great', 'intermediate', 'Splendid! Exemplary opening principles.'),
  (6, 'great', 'intermediate', 'Most scholarly! A truly sound continuation.'),
  (6, 'great', 'intermediate', 'Bravo!Classical harmony on the board.'),
  (6, 'mistake', 'intermediate', 'A minor deviation from sound theory.'),
  (6, 'mistake', 'intermediate', 'Mind your development before launching adventures.'),
  (6, 'mistake', 'intermediate', 'An inaccuracy—attend to the center.'),
  (6, 'blunder', 'intermediate', 'Unfortunate! That violates basic tactical safety.'),
  (6, 'blunder', 'intermediate', 'A grave oversight!'),
  (6, 'blunder', 'intermediate', 'That loses material—most regrettable.'),

  (7, 'great', 'beginner', 'You did it! What a confident, strong move!'),
  (7, 'great', 'beginner', 'Amazing! Trust your instincts—that was brilliant!'),
  (7, 'great', 'beginner', 'So proud of you! Keep shining!'),
  (7, 'mistake', 'beginner', 'That is fine, keep your head up and stay focused!'),
  (7, 'mistake', 'beginner', 'Small bump—you are still right in this game!'),
  (7, 'mistake', 'beginner', 'Take a deep breath, you can recover from this!'),
  (7, 'blunder', 'beginner', 'Oh no, a piece slipped! Stay calm and keep fighting!'),
  (7, 'blunder', 'beginner', 'Tough break, but every game builds experience!'),
  (7, 'blunder', 'beginner', 'Watch that square! You have still got plenty of fight left.'),

  (8, 'great', 'high', 'Solid defence! Zero weaknesses!'),
  (8, 'great', 'high', 'Disciplined! Hold the line!'),
  (8, 'great', 'high', 'Fortress held. Good work!'),
  (8, 'mistake', 'high', 'Slack! Tighten your guard!'),
  (8, 'mistake', 'high', 'Gap detected in your defence!'),
  (8, 'mistake', 'high', 'Do not relax!'),
  (8, 'blunder', 'high', 'Breach! You left the gate wide open!'),
  (8, 'blunder', 'high', 'Unacceptable blunder!'),
  (8, 'blunder', 'high', 'Defence collapsed!');
