# Architecture & Design Decisions

## Phase 15: Reporting and administration

Reports are limited to five per reporter per UTC day. A warning creates an
in-app notification. Moderators can ban ordinary users, while admins can also
ban moderators. Admin accounts cannot be banned through the report queue.
Ban transactions revoke sessions and abort active games without rating changes.

Statistics use UTC dates. Game length is measured in full-move equivalents
(plies divided by two). Active users are accounts seen in the last 24 hours.
Outcome percentages and game-type totals include finished games only.

## Phase 13c: Game review

Stockfish evaluates the initial position and each subsequent position at depth 12.
Scores and best moves are stored from White's perspective. Move accuracy uses the
mover's winning chances and each player's accuracy is the arithmetic mean of their
move accuracies. The Win% and move accuracy formulas are credited to
[Lichess](https://lichess.org/page/accuracy). The game-level averaging here follows
the project prompt.

Classification uses winning-chance loss in percentage points. Losses of 30 or more
are blunders, 20 or more misses, 12 or more mistakes, 6 or more inaccuracies, and
3 or more good moves. Below 3, the engine's first choice is best and other moves
are excellent. Brilliant, great, tricky and book remain unused because a single
depth-12 evaluation cannot establish those qualities reliably.

Participants can save reviews. Finished-game reviews are publicly readable.
Saving replaces the existing review and updates all move classifications in one transaction.

## Phase 11: Hint-Assisted Puzzle Elo Credit
- **Decision**: A hint-assisted puzzle solve (`used_hint = 1`) awards **half credit** of an unassisted solve's Elo gain:
  - Unassisted solve (`K = 24`): `delta = Math.round(24 * (1 - expected))`
  - Hint-assisted solve: `delta = Math.round(0.5 * 24 * (1 - expected))`
  - Failed attempt: `delta = Math.round(24 * (0 - expected))`
- **Rationale**: Using half of the positive win delta (instead of `score = 0.5`, which yields 0 or negative rating change against equal/lower-rated puzzles) ensures a solved-with-hint puzzle still rewards progress at 50% credit while incentivizing unassisted calculation.

## Phase 13b: Play vs Computer Bots
- **Bot Game Clocks**: Bot games' clocks are **not enforced by the server**; any timer chosen on `/play/computer` is client-side display only. If no `time_control_id` is supplied, the server uses an existing default time control (e.g., 10 min Rapid).
- **Client-Submitted Bot Replies**: `POST /api/games/:id/bot-reply {uci}` accepts the engine's move from the client because bot games are always **unrated** (`is_rated = 0`). The server still validates that it is a bot game owned by the caller, that it is the bot's turn, and that the move is legal via `chess.js`.
- **Bot Elo → Stockfish Strength Mapping**:
  - `elo < 600` (e.g. PawnBot 400): `Skill Level = 0`, `depth = 1`, `thinkDelay = 350ms`
  - `600 <= elo < 1000` (e.g. KnightBot 700): `Skill Level = 2`, `depth = 2`, `thinkDelay = 400ms`
  - `1000 <= elo < 1300` (e.g. BishopBot 1100): `Skill Level = 5`, `depth = 4`, `thinkDelay = 450ms`
  - `1300 <= elo < 1650` (e.g. RookBot 1450): `UCI_LimitStrength = true`, `UCI_Elo = elo`, `depth = 6`, `thinkDelay = 500ms`
  - `1650 <= elo < 2000` (e.g. QueenBot 1850): `UCI_LimitStrength = true`, `UCI_Elo = elo`, `depth = 8`, `thinkDelay = 550ms`
  - `elo >= 2000` (e.g. GrandBot 2200): `UCI_LimitStrength = true`, `UCI_Elo = elo`, `depth = 10`, `thinkDelay = 600ms`


npm audit: 4 client advisories (vite/esbuild dev server, react-router). Fixes need major upgrades, deferred to polish phase. Low risk for a local project.

## Forgot Password OTP & Login Success Animation
- **OTP flow**: Uses 3 rate-limited endpoints (`POST /api/auth/forgot-password`, `/verify-reset-otp`, `/reset-password`) backed by `password_reset_otps` (migration `018_password_resets.sql`). Both the 6-digit OTP (salted with `userId`) and single-use reset token are HMAC-SHA256 hashed with `SESSION_SECRET`; OTP locks after 5 wrong attempts and expires in `OTP_TTL_MINUTES` (default 10 min). Resetting updates the password and revokes all active sessions in one transaction.
- **Email delivery**: Optional SMTP configuration (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`) in `server/src/config/env.js` via `nodemailer`. When SMTP vars are omitted in development, OTPs log to the server console so local testing works without breaking startup; production refuses to log OTPs without SMTP.