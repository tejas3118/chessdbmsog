# Project handoff

## Workspace

- Local project folder `C:\chesscom clone dbms\chessdbmsog`.
- At handoff, the checked-out branch is `main`, tracking `origin/main`.
- Latest commit at handoff is `80a6787` (`Add King of the Hill,Chess 960 and three check variant`).
- The local `feature/king-of-the-hill` branch also exists. Check `git status -sb` before making changes.
- Read `AGENTS.md` and `PROJECT_RULES.md` first. Never read or print `.env`, reset the database, or edit applied migrations.

## What is built

- React/Vite client in `client/`, Express/Socket.IO/SQLite server in `server/`.
- Chess play, bots, analysis/review, game history/replay, puzzles, lessons, clubs, profiles and settings are present.
- The Variants page supports King of the Hill, Three-check and Chess960 online as unrated games. Standard chess uses chess.js and variants use chessops.
- Chess960 stores its starting FEN and supports king-to-rook castling. Three-check counts are reconstructed from server-validated moves.
- The Variants options panel scrolls independently on desktop.
- Migrations through `016_chess960.sql` cover the variant schema. Server startup applies pending migrations.

## Run and verify

Use Node 20+ and install dependencies in each package if needed with `npm --prefix server ci` and `npm --prefix client ci`. Keep the existing local database and environment configuration private.

From the repo root, start the server and client in separate terminals with `npm --prefix server run dev` and `npm --prefix client run dev`.

Run `npm --prefix server test -- --maxWorkers=2 --minWorkers=2`, `npm --prefix client test` and `npm --prefix client run build`.

The last variant verification passed 136 server tests, 30 client tests and the client build. Browser-based two-player variant play and Chess960 castling interaction still need manual verification.

## Next session

1. Open the same local folder in Codex under the new account and give it workspace access.
2. Read the project instructions and this handoff, then check the current branch and working tree.
3. Verify `/variants` in a browser, including independent panel scrolling and Chess960 castling by moving the king onto its rook.
4. Continue with the next task the user specifies. The previous chat itself does not transfer to the new account.

Suggested first message for the new account

> Read AGENTS.md, PROJECT_RULES.md and docs/HANDOFF.md. Check the branch and working tree. Continue from the existing project without resetting the database or reading .env. Tell me when ready.
