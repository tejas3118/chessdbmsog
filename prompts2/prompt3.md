Follow PROJECT_RULES.md. Task: fix the boards on /play/computer, /play/local, /puzzles, /puzzles/daily and /analysis.

1. The board is taller than the screen, so ranks and buttons get cut off. Use one shared layout: a square board sized with CSS min() from the available width and height, leaving room for player cards, clocks and buttons.
2. /puzzles: move the 4 stat cards from above the board to the right side panel.
3. Clicking a piece then a target square must move it. Show dots on legal squares. Drag and drop must still work.
4. Do not change game, clock or scoring logic.

Done when:
- At 1366x768 and 1920x1080, all 8 ranks and all buttons show without scrolling.
- Click-to-move and drag both work on all five pages, and illegal moves are rejected.
- Existing tests pass.