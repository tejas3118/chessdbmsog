Fix two bugs shown in the attached screenshots and add four bots. Read only the related files. No redesign, refactor, new dependencies or browser-agent testing.

1. /play/computer crashes with "selectedBot is not defined".
- Define selectedBot in the correct component state and pass it wherever it is used.
- Show the bot list, let me select a bot, and make Play start a game against it.
- Handle loading and empty states without crashing. Do not just hide the error.

2. Add these bots using the existing bot data structure and engine, keeping any existing bots:
- Jenil, 400 Elo (default selection)
- Meet, 500 Elo
- Tejas, 800 Elo
- Affan, 900 Elo
Give each an initial-letter avatar and a short neutral greeting. Their strength must actually differ, not just the label. If the engine cannot limit itself to these ratings, use difficulty or depth settings with some random weaker moves (most for Jenil, least for Affan), and tell me the ratings are approximate.

3. Local 2P clocks show "NaN:NaN".
- Trace how the time control reaches the local game and fix the cause, not only the display.
- Parse initial time and increment as numbers. If none is selected, default to 10 min.
- White's clock runs first; clocks switch after each legal move and apply increment.
- At 0:00 stop both clocks, lock the board and show the result (draw if the opponent cannot possibly checkmate).

CHECK: run one build check. Verify that all four bots can be selected and reply to a move, and that Local 2P counts down with 1 min, 3+2 and 10 min. Start the dev server and give the exact localhost links for /play/computer and Local 2P. List changed files in under 6 lines.