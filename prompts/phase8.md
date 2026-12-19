Phase 8 only: client UI for live games, reusing the phase 6 components.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/play.md, and the socket events in server/src/sockets and server/src/services/gameService. In client: npm i socket.io-client.

BUILD
- src/api/socket.js (one socket instance, auto-reconnect) and hook useGameSocket.
- Page /play: quick-play pills for the seeded time controls grouped bullet/blitz/rapid; "Custom challenge" modal (time control or custom minutes+increment, rated toggle, color choice only when unrated, rating range Any/+-25..+-400, "Create challenge link"); open-challenges list with Accept; a searching screen with elapsed time and Cancel; error toast for ALREADY_IN_GAME.
- Page /game/:id: <GameBoard> wired to the server (read-only when not your turn or game over; send moves over the socket; on a rejected move snap back and show a toast), <GameClock> for both sides driven by server time (interpolate locally with requestAnimationFrame, correct on every game:move, compensate offset using server_time), <MoveList>, <PlayerCard>s, buttons: resign (confirm), offer draw / accept / decline banner, abort (visible only before the 2nd ply), flip, copy PGN.
- <GameOverModal>: result, termination reason, rating change (+/-N), buttons Rematch / New game / Review (Review disabled until phase 9).
- Handle: opponent-disconnected banner with countdown; refresh mid-game restores position and clocks; same game open in two tabs; unknown game id (404 state); spectator on a finished game (read-only).
- /join/:token page for challenge links.

DONE WHEN: two browsers (normal + incognito), two users: find each other via quick play, play with working clocks, draw offer, resign, finish by checkmate and by timeout, see rating changes; refresh mid-game restores the game; `npm run build` passes. Update docs/PROGRESS.md. Do not start phase 9.