RULES: ChessDB puzzle task. Reuse the existing player, API and DB. Read
only puzzle-related files. No code recaps. Don't reset existing progress.

1. NO REPEATS
- Save per user in the DB: puzzleId, mode, result (solved/failed), date.
  Mark a puzzle seen as soon as it is shown; unique per user + puzzle.
- Every new puzzle, in every mode, must exclude the user's seen ones
  (server side).
- Levels and Daily: choose unseen puzzles when the user first opens that
  level or date, then save the set so refresh shows the same ones.
- Refresh resumes an unfinished puzzle.
- Only deliberate replays may repeat: Retry, Daily "Try Again" and
  Custom "Failed".
- If no unseen puzzle matches, show "No new puzzles for these filters".

2. MOVE FEEDBACK (all modes)
- Correct move: green tick badge on the destination square.
- Wrong move: red cross badge on the moved piece for 800ms, then return
  the piece and remove the cross. Block input during this.
- Then apply each mode's existing rule (lose a heart, end Survival, etc).
- An alternative checkmate counts as correct.

3. RESULT SYMBOLS
- Puzzle finished: large green tick and "Solved" in the panel; red cross
  and "Failed" if failed.
- Show the same symbols on puzzle numbers, level puzzles and Rush history.

TEST: solve and fail puzzles in two modes, refresh, and confirm none
reappear. Give files changed and a localhost link, then stop.