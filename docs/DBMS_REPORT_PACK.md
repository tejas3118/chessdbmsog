# ChessDB DBMS report pack

## Problem and scope

ChessDB supports accounts, live and bot chess, game history, ratings, puzzles,
clubs and moderation. The database must preserve legal relationships, record
moves and results, and update ratings consistently when games finish.
See the [requirements](../requirements/CHESS_PLATFORM_REQUIREMENTS.md).
Tournament tables exist in the schema. Tournament play is outside the verified
flows of this report.

## Design

- [ER diagram](ER_DIAGRAM.md) and [relational schema](RELATIONAL_MODEL.md)
- [Normalization analysis](NORMALIZATION.md) covers composite keys, functional
  dependencies, lossless decomposition and deliberate denormalization.
- [Schema notes](SCHEMA_NOTES.md) describe archive indexes and query plans.

## Integrity

Primary keys identify users and games. Composite keys identify moves by game
and ply and ratings by user and category. Foreign keys protect relationships.
CHECK constraints restrict statuses and game results. The user-insert trigger
creates ratings and preferences. The move-insert trigger rejects moves in
inactive games. The leaderboard and game-stat views expose reusable aggregates.
See [triggers](TRIGGERS.md) and [integrity demos](INTEGRITY_DEMOS.sql).
SQLite has no SQL GRANT or REVOKE. The API enforces roles, as described in
[authorization examples](AUTHORIZATION.sql).

## Ten queries on the development seed

Run `npm run db:reset` on a disposable database, then
`node scripts/report-sample.js` from server. The query numbers refer to
[SAMPLE_QUERIES.sql](SAMPLE_QUERIES.sql). Results below are real excerpts from
the Phase 16 temporary clone before playing the verification game.

| Query | Result rows | First results |
|---|---:|---|
| Q3 Active users by streak | 12 | nm_player 21, admin 14, eve 12 |
| Q5 Highest-rated bots | 5 | GrandBot 2200, QueenBot 1850, RookBot 1450 |
| Q7 Club owners with awards | 3 | User IDs 3, 4, 5 |
| Q12 Games by class | 3 | rapid 20, blitz 15, bullet 10 |
| Q13 Clubs with at least four members | 3 | Blitz Arena 5, Endgame Lab 5, Tactics Central 4 |
| Q14 Puzzle ratings by theme | 11 | sacrifice 1375, mateIn2 1350, fork 1250 (average) |
| Q18 Above-average rapid ratings | 5 | ivan 1245, nm_player 1243, frank 1231 |
| Q25 User game stats view | 8 | alice rapid 1 win, 2 draws, 3 losses |
| Q27 Rating ranks | 9 | blitz: user 12 rank 1, user 7 rank 2, user 4 rank 3 |
| Q30 Most active users | 5 | alice 11, ivan 11, heidi 9 |

## Transactions and concurrency

The game-finish transaction updates the game and both ratings and records
rating history. A stale rating version causes a retry. The following output
came from `npm run demo:acid` and `npm run demo:concurrency`.

```text
PASS [Commit]: game finished + both ratings committed (1216/1184)
PASS [Atomicity]: 3rd-statement failure rolled back both rating updates (still 1216/1184)
PASS [Consistency]: CHECK violation rolled back entire transaction (rating still 1216)
PASS [Isolation]: Readers in WAL mode see consistent snapshots; uncommitted writes are invisible to other connections.
PASS [Durability]: journal_mode=wal persists committed WAL frames on disk across crashes.
PASS [Naive Lost Update]: expected 1226 if serialized, got 1210 (c1's +16 was overwritten)
PASS [BEGIN IMMEDIATE]: c2 caught SQLITE_BUSY, retried after commit -> final=1226
PASS [Optimistic Version]: c2 got 0 rows changed on stale version, retried -> final=1226
```

The isolation and durability lines describe WAL behavior. The demo checks the
WAL setting and exercises rollback, but does not simulate a crash.

## Index demo

`npm run demo:index` used 100,000 games in a temporary database.
Timings vary by machine and run.

| Query | Before | After |
|---|---|---|
| White player, ordered by date | 2.322 ms, scan and temporary sort | 0.043 ms, covering index |
| Active games | 3.092 ms, scan | 0.064 ms, status index |

The measured plans were
`SCAN games | USE TEMP B-TREE FOR ORDER BY` and
`SEARCH games USING COVERING INDEX idx_demo_games_white_started (white_user_id=?)`
for Q1, and `SCAN games` and
`SEARCH games USING INDEX idx_demo_games_status (status=?)` for Q2.

## Screenshot checklist

- Home dashboard with account and recent games
- Live board after a legal move, with clocks and move list
- Archive and replay of a finished game
- Game review with evaluation bar, graph and classification badges
- Leaderboard with a time-class filter
- Rated puzzle and daily puzzle
- Club detail and member posts
- Profile and report modal
- Moderator report queue and admin statistics and users pages
- Terminal output for the ACID, concurrency and index demos

Capture screenshots with disposable demo accounts. Browser screenshots were
not captured in this verification run.

## Limitations and future work

Ratings use Elo. Glicko-2 could model uncertainty more explicitly. SQLite WAL
supports concurrent readers and one writer at a time. PostgreSQL or MySQL
would require deployment and SQL changes. Their GRANT/REVOKE privileges can
complement application roles. SQLite relies on file permissions.

Stockfish analysis and bot choices run in the browser. Server-side engine
analysis could provide independently computed reviews. The seeded tournament
schema does not establish a working tournament workflow. Browser verification
of review and moderation flows remains pending.

## Phase 16 verification

The README setup was simulated in a fresh temporary Git clone. Dependency
installation, environment generation, reset, tests, build, demos and integrity
checks succeeded. The default API port was occupied during startup. With
alternate ports and a matching proxy, the Vite page and API health endpoint
both returned HTTP 200.
An API test played e4 and resigned in a bot game, followed by `db:check` printing
`OK`. Browser UI operation was not verified because browser access had been
blocked by the approval gate.

The route test suite covers unauthenticated requests and club membership.
Additional tests check role boundaries, cookie HttpOnly and SameSite flags,
Helmet headers, CORS and the authentication rate limit. Production cookies
also set Secure when `NODE_ENV=production`.

The history scan found no tracked .env files in reachable history. A patch scan
outside .env files found no matches for the tested credential patterns.
This does not prove the absence of all secrets or cover unreachable commits.
The tracked example contains a placeholder. .env contents were not inspected.

The npm audits on the temporary install reported 6 server findings
(3 critical, 3 moderate) and 4 client findings (1 critical, 1 high, 2 moderate).
The production-only audit reported 0 server findings and 2 client findings
(react-router high, react-router-dom moderate). The suggested client fixes
include major upgrades to React Router and Vite. No forced upgrades were
applied. Review those upgrades and rerun tests before deployment.
