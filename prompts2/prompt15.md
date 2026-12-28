Fix this bug: a game keeps going after a player's clock reaches zero.
Read only the clock, game-state and move-handling files. No redesign or refactor. A backend change is allowed only for this fix.
- At 0:00, end the game immediately: the player who ran out loses (draw if the opponent cannot possibly checkmate).
- If the server manages games, the server must enforce timeouts, even if a player closes the tab, and reject later moves. Do not trust the browser clock alone.
- Lock the board, stop both clocks, show the result and save it once, updating ratings through the existing flow.
- Apply to online, bot and local games. Refreshing must not reset a clock.
Test with a very short temporary time control, then remove it. Give the exact localhost link and list changed files in under 6 lines.