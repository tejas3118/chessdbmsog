# Project Rules

- **Stack**: Node 20+, Express, `better-sqlite3` (raw SQL, NO ORM), Socket.IO, `chess.js` (server validates all moves), React + Vite client, Vitest.
- **Layers**: `routes -> services -> repositories` (the only place with SQL). `db/` holds migrations and seeds.
- **SQL**: Parameterized only. Every connection runs `PRAGMA foreign_keys=ON` and `PRAGMA journal_mode=WAL`. Multi-step writes use a transaction.
- **Migrations**: Schema changes only via new numbered files in `server/src/db/migrations`; never edit a merged one.
- **Environment**: Env is read ONLY in `server/src/config/env.js`; app exits with a clear message if a var is missing or still the placeholder.
- **Secrets**: Never read, print, log, or commit `.env`. No secrets in client code; client has no `.env`.
- **Security**: `bcryptjs`, `httpOnly` `sameSite=lax` cookies, `helmet`, `CORS=CLIENT_ORIGIN`, rate-limit auth routes, `zod` validation, never trust client chess moves.
- **Errors**: `{"error":{"code":"X","message":"..."}}` with correct HTTP status.
- **Clean UI**: No ads/trackers. Do not copy chess.com branding or assets.
- **Workflow**: Each phase: do only that phase, update `docs/PROGRESS.md`, final reply max 10 lines. If unclear, pick the simplest option and log it in `docs/DECISIONS.md`.

- **Existing work**: Keep current features, routes and role checks working.
- **Data**: Never delete or reset the database.
