RULES: ChessDB, existing stack. Read only files needed for this task.
Don't open data/ or seed/. Reuse the chessboard, theme and auth; don't
break other features. No code recaps. Finish with files changed, how to
test and a localhost link, then stop.

Make the "Puzzles" menu item a level map like Candy Crush.
- 50 levels, 5 puzzles each, Rating rising from about 400 to 2900.
- Prefer RatingDeviation <= 90. Same level = same puzzles for everyone.
- Solve all 5 to unlock the next; failed ones can be retried.
- Stars: 3 with no mistakes or help, 2 with up to 2, else 1.
- Save progress per logged-in user in the database.