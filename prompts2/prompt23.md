RULES: ChessDB task. Reuse the existing chessboard, game pages, SQLite
and theme. Read only related files. No code recaps. Finish with files
changed and how to test, then stop.

- At game end show a result popup with "Game Review", "New Game" and
  "Rematch" (where supported).
- Make sure every game's moves are saved.
- Analyse all positions at a fixed depth of 14 with a progress bar; cache
  the result in SQLite.
- Classify by the mover's win % lost, where
  win% = 100 / (1 + exp(-0.00368208 * centipawns)):
  Best = engine's move; Excellent <= 2; Good <= 5; Inaccuracy <= 10;
  Mistake <= 20; Blunder > 20. Book = found in the openings table.
  Handle mate scores as 100 or 0.
- Show counts for both players and an icon beside each move.