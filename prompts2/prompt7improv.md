Follow PROJECT_RULES.md. Task: turn the game list on /games/archive, and recent games on /home, into one shared compact table. Do not touch puzzles.

Columns:
1. Time control: small icon for bullet/blitz/rapid with "3+2" under it.
2. Players: two stacked rows (White on top), each with avatar or placeholder, colour square, name, rating and country flag if the country is known.
3. Result: 1/0 or ½/½ stacked, with a green + , red - or grey = badge for my result.
4. Accuracy: the value if reviewed, otherwise a Review button.
5. Moves: number of moves.
6. Date: like "Dec 28, 2026", in the user's local time. Stored times are UTC.

Also:
- Clicking a row opens the replay. PGN becomes a small icon button.
- Move the opening name to a tooltip on the row.
- Use flag-icons for flags. Use our own icons, no chess.com assets.
- On small screens hide Moves and Date.

Done when:
- It looks clean at 1366x768 with no horizontal scroll.
- Buttons work without also opening the replay.
- Existing tests pass.

The attached image is only a layout reference for spacing and columns. Do not copy its logo, icons or images.