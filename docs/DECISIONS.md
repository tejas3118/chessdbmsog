# Architecture & Design Decisions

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
