# Architecture & Design Decisions

## Phase 11: Hint-Assisted Puzzle Elo Credit
- **Decision**: A hint-assisted puzzle solve (`used_hint = 1`) awards **half credit** of an unassisted solve's Elo gain:
  - Unassisted solve (`K = 24`): `delta = Math.round(24 * (1 - expected))`
  - Hint-assisted solve: `delta = Math.round(0.5 * 24 * (1 - expected))`
  - Failed attempt: `delta = Math.round(24 * (0 - expected))`
- **Rationale**: Using half of the positive win delta (instead of `score = 0.5`, which yields 0 or negative rating change against equal/lower-rated puzzles) ensures a solved-with-hint puzzle still rewards progress at 50% credit while incentivizing unassisted calculation.
