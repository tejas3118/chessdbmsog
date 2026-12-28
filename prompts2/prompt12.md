Read CHESSDB_RULES.md. The TOP screenshot is the target, the BOTTOM is our current page. Make clicking Play in the sidebar open a landing page matching the top one.

LAYOUT (desktop)
- Left: large square board, nearly full viewport height, green and cream, starting position, coordinates inside the squares. "Opponent" with avatar above it; current user with avatar and flag below. Use the existing board component, not an image.
- Right of board: "Play Chess" panel with icon header and stacked cards, same height as the board area.
- No ad column. Center the board and panel.

CARDS (icon, bold title, subtitle; whole card clickable)
1. Play Online: Play vs a person of similar skill
2. Play Bots: Challenge a bot from Easy to Master
3. Play Coach: Learn as you play a game with Coach
4. Play a Friend: Invite a friend to a game of chess
5. Tournaments: Join an Arena where anyone can win

ROUTING
Move the current Play Online screen (Quick Play, time controls, rated toggle, Open Challenges, Local 2P, Custom Challenge) unchanged to the Play Online card's destination. Point the other cards to existing pages.

RESPONSIVE: on narrow screens stack board then full-width cards, with no horizontal scrolling.