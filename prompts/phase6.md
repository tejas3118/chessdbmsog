Phase 6 only: reusable chessboard + local two-player game. No server communication for moves.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/play.md (section 2, gameplay deep-dive).

BUILD in client/src/components/chess/ (libraries react-chessboard + chess.js; read the INSTALLED react-chessboard version's docs for its props, they differ between major versions; chess.js move() throws on illegal moves, so use try/catch):
- <GameBoard>: drag and click-to-move, legal-move dots, last-move highlight, check highlight, promotion picker (Q/R/B/N), flip, coordinates / board theme / piece set from the user's preferences (defaults for guests), read-only mode.
- <MoveList>: SAN in pairs, click a move to jump there, arrow keys to step, current ply highlighted.
- <PlayerCard> (name, rating, captured pieces, material difference) and <GameClock> (display only, counts from props).
- <GameOverModal>: result + reason (checkmate, stalemate, threefold repetition, insufficient material, draw).
- Sounds: move, capture, check, end. WebAudio tones or CC0 files only; honor the play_sounds preference.
- Hook useChessGame holds all chess state so later multiplayer reuses the components unchanged.
- Page /play/local: two players on one board with a demo clock; buttons: flip, undo, new game, copy/download PGN, load FEN.

TESTS (vitest) for useChessGame: fool's mate = checkmate; a known stalemate FEN; en passant; both castlings; promotion; threefold repetition; insufficient material.

DONE WHEN: tests pass and a full game with a promotion and a castle plays correctly on /play/local with the right game-over modal. Update docs/PROGRESS.md. Do not start phase 7.