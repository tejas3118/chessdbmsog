Make the existing, unclickable "Play Coach" menu item work, using our existing board and game logic.
- Before the game: show the selected coach, a "Change coach" link, colour choice and level: Beginner, Intermediate, High.
- Opponent: Stockfish in a Web Worker (reuse existing engine if any). Beginner: lowest skill plus some random legal moves. Intermediate: about 1500. High: about 2200.
- Auto-save finished games to Game History if the toggle is on, including every move.
Test all 3 levels; no freezing or illegal moves.

In Play Coach games only, the selected coach reacts after every move (mine and theirs) with a speech bubble, avatar expression and voice.
- Lines depend on coach, event (great, good, mistake, blunder, check, capture, start, end) and level. Beginner: gentle, with simple hints. Intermediate: brief advice. High: short and direct.
- Store original lines in table "coach_lines", several per combination, no immediate repeats.
- A new line stops the previous speech. Respect mute and Voice settings.
- Normal games: coach stays silent while playing.