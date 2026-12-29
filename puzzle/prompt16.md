RULES: ChessDB puzzle task. Reuse the existing puzzle player, chessboard
and the legal-move display from the Play page. Read only related files.
No code recaps.

1. CUSTOM PUZZLES: HINT AND SOLUTION
- After Start is clicked and a puzzle is on the board, show "Hint" and
  "Show Solution" buttons side by side in the right panel, above the
  "Include" filter.
- Hidden before Start. Always visible without scrolling.
- Hint: first click highlights the piece, second the target square.
- Show Solution: play the remaining moves 1s apart and mark the puzzle
  failed.
- Disable both while moves are animating and after the puzzle ends.
- Changing filters applies from the next Start.

2. LEGAL MOVES (all puzzle modes)
- Clicking or dragging one of the user's pieces highlights its square.
- Show a dot on each legal empty square and a ring on each capture,
  including castling, en passant and promotion.
- Use chess legality (pins and checks), not just the solution move.
- Click a marked square to move; clicking elsewhere clears the marks.
- No marks for the opponent's pieces or during auto-moves.

TEST: in Custom Puzzles use Hint and Show Solution, and check the marks
for a pinned piece and a king in check. Give files changed and a
localhost link, then stop.