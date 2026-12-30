RULES: ChessDB task. Reuse the existing chessboard, game pages, SQLite
and theme. Read only related files. No code recaps. Finish with files
changed and how to test, then stop.

- Run Stockfish (WASM) in a Web Worker so the board never freezes.
- Vertical eval bar beside the board, from White's point of view, showing
  score or mate; flips with the board.
- Online games: hidden and engine off until the game ends.
- Bot and coach games: off by default, with a toggle to turn it on.
- Finished games and Openings explorer: available, on by default.
- Left/Right arrows step through moves, Up/Down jump to start/end.
  During a live game this only views history: no moving until back at the
  latest position, and clocks keep running.

  