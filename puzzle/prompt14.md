RULES: ChessDB UI fix. Reuse the existing puzzle player, chessboard and
DB. Read only puzzle-related files. No code recaps.

1. BOARD SIZE (all puzzle modes)
- Square board filling the screen height, like Chess.com: size =
  min(100vh - 32px, width left after sidebar and right panel).
- Small, even gap to the right panel (about 360px wide).
- Pieces and coordinates scale with it; drag and click stay accurate;
  resizes with the window.
- Move Hint and Show Solution into the panel's footer so they don't
  shrink the board. Footer buttons must always be visible.
- Stack vertically on mobile.

2. DAILY PUZZLE NUMBERS
- Show circles 1-5 in the panel. Highlight the current one; mark solved
  green and failed red.

3. DAILY HEARTS
- 5 red hearts, separate from the numbers, shared across all 5 puzzles.
  They do not show progress and don't reset between puzzles.
- Lose 1 for each wrong move, hint click or Show Solution.
- Used hearts turn into grey outlines.
- Save hearts and progress per user and date, so refresh doesn't reset.

4. FAILING
- If hearts reach 0 before all 5 are solved, stop play and show
  "Failed Daily Puzzle on [date]" with a "Try Again" button.
- Try Again lets the user solve that day's puzzles for practice. The
  recorded result stays failed; label it "Practice".
- If the fifth puzzle is solved as the last heart is lost, count it
  as solved.

TEST: board at 1920x1080 and a smaller window; lose all hearts, refresh,
then try again. Give files changed and a localhost link, then stop.s