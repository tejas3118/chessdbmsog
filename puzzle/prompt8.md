RULES: ChessDB, existing stack. Read only files needed for this task.
Don't open data/ or seed/. Reuse the chessboard, theme and auth; don't
break other features. No code recaps. Finish with files changed, how to
test and a localhost link, then stop.

Enable "Puzzle Rush": 1, 3, 5 min and Survival.
- Random puzzles, starting easy and getting harder; no repeats in a run.
- Timed: a wrong move skips the puzzle. Survival: a wrong move ends it.
- No hints or solutions. Clock must stop the game at 0:00.
- Show score and save the best per mode per user.