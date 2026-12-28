Follow PROJECT_RULES.md. Task: improve /analysis only. Do not touch the puzzle pages; they are on hold.

1. Show the ECO code and opening name above the move list, using a small local JSON file. Show nothing if unknown.
2. Add a toggle that draws an arrow for Stockfish's best move.


 Task: improve the game archive, replay and review pages. Do not touch puzzles.

1. /games/archive: show date/time, player ratings, opening name, accuracy (only if reviewed) and a PGN download per game.
2. /game/:id/replay: add Review and Analyze buttons that open the same game.
3. /game/:id/review: move-type counts for White and Black separately, a short text verdict, and "Show Best Move" and "Retry" for mistakes.

Done when:
- Common openings are named correctly.
- The arrow updates after every move and hides when toggled off.
- Existing tests pass.
- A downloaded PGN loads in /analysis or any PGN viewer.
- Unreviewed games show no errors.
- Existing tests pass.