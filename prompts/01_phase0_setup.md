Do ONLY this setup phase. No app code. Never modify requirements/.

1. Create .gitignore (one per line): node_modules/ dist/ build/ coverage/ *.log .env .env.* !.env.example server/data/ *.db *.db-wal *.db-shm .DS_Store .vscode/ .idea/
2. Create folders server/ client/ docs/ prompts/ (.gitkeep in empty ones). git mv prompt1 prompts/00_requirements_gathering_prompt.md
3. Overwrite README.md (UTF-8): title "ChessDB", 3-line description (chess platform, DBMS course project), stack, folder tree, "Setup" TODO, "Team" TODO.
4. Create PROJECT_RULES.md with these rules:
- Stack: Node 20+, Express, better-sqlite3 (raw SQL, NO ORM), Socket.IO, chess.js (server validates all moves), React+Vite client, Vitest.
- Layers: routes -> services -> repositories (the only place with SQL). db/ holds migrations and seeds.
- SQL: parameterized only. Every connection runs PRAGMA foreign_keys=ON and PRAGMA journal_mode=WAL. Multi-step writes use a transaction.
- Schema changes only via new numbered files in server/src/db/migrations; never edit a merged one.
- Env is read ONLY in server/src/config/env.js; app exits with a clear message if a var is missing or still the placeholder.
- Never read, print, log or commit .env. No secrets in client code; client has no .env.
- Security: bcryptjs, httpOnly sameSite=lax cookies, helmet, CORS=CLIENT_ORIGIN, rate-limit auth routes, zod validation, never trust client chess moves.
- Errors: {"error":{"code":"X","message":"..."}} with correct HTTP status.
- No ads/trackers. Do not copy chess.com branding or assets.
- Each phase: do only that phase, update docs/PROGRESS.md, final reply max 10 lines. If unclear, pick the simplest option and log it in docs/DECISIONS.md.
5. Create server/.env.example with exactly:
NODE_ENV=development
PORT=4000
CLIENT_ORIGIN=http://localhost:5173
DB_PATH=./data/chess.db
SESSION_SECRET=change-me-generate-a-long-random-string
SESSION_TTL_DAYS=30
BCRYPT_ROUNDS=12
6. Create server/.env by copying the example, then replace SESSION_SECRET with 48 random bytes (base64url) from node crypto. Do not print it.
7. Create docs/PROGRESS.md with checkboxes: 0 setup(done), 1 schema, 2 seeds+Module1/2 docs, 3 Module3 SQL+transactions docs, 4 backend auth, 5 frontend shell, 6 chessboard, 7 multiplayer server, 8 multiplayer client, 9 archive/leaderboard, 10 friends/notifications, 11 puzzles, 12 clubs, 13 bots+analysis, 14 tournaments+admin, 15 final report. Create empty docs/DECISIONS.md.

Verify and show output: `git status` does not list server/.env; `git check-ignore -v server/.env server/data/chess.db` matches both. Do not start phase 1.