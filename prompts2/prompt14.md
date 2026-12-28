Make the pages opened from the /play cards match the attached Chess.com screenshots. The localhost screenshot is our current /play page.

LIMITS: Save tokens. Read only the Play, Bots, board and routing files. No project scan, long plan, refactor, new dependencies or browser-agent testing. Front end only; keep existing game logic, matchmaking and routes. No ads, fake data or Chess.com names, characters or artwork.

Do in this order, keeping the app runnable after each step:
1. Shared layout: board on the left, right panel beside it. Opponent and clock above the board, current user, flag and clock below. Board size must fit the viewport height so all 8 ranks show without scrolling (apply to /play too). Stack on mobile.
2. Play Online: panel tabs New Game, Games, Players. New Game has a time-control dropdown (all existing controls), big green Start Game, then Custom Challenge, Play a Friend, Tournaments. Keep rated toggle and Local 2P. Games shows existing open challenges; Players shows friends.
3. Play Bots: panel with selected bot and speech bubble, collapsible difficulty groups with avatar grid (existing bots only), time dropdown, green Play button.
4. Play Coach (enable the card): coach speech bubble; levels Casual, Balanced, Challenging; green Play. Play starts an existing bot game at easy, medium or hard strength. Note "Hints coming soon".
5. Tournaments (enable the card): large modal over Play Online with close button, tabs Current, Schedule, Watch, Create, and columns Time, Type, Game Time, Duration, Status, Players, Join. Show real tournaments if they exist; otherwise "No tournaments yet" and disable unfinished tabs.

Play a Friend: keep the current behavior.

FINISH: run one build check, start the dev server and give the exact localhost /play link from the terminal. Reply in under 8 lines. If quota runs low, stop after the current step and give the link.