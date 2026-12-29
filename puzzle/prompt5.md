RULES: ChessDB, existing stack. Read only files needed for this task.
Don't open data/ or seed/. Reuse the chessboard, theme and auth; don't
break other features. No code recaps. Finish with files changed, how to
test and a localhost link, then stop.

Build puzzle API endpoints (by ID, random with rating/theme filters) and
one reusable puzzle player for all modes.
- FEN is before Moves[0]: auto-play it; the user solves from Moves[1],
  playing the side to move after it. Auto-play opponent replies.
- Accept any checkmating move as correct.
- Slow moves: 600ms delay before auto moves, 400ms piece animation.
- Hint: first click highlights the piece, second the target square.
- Show Solution: plays remaining moves 1s apart; puzzle counts as failed.
- Retry and Next buttons. A mode can disable Hint and Solution.