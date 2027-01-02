# Project Progress

- [x] 0. Setup
- [x] 1. Schema
- [x] 2. Seeds + Module 1/2 docs
- [x] 3. Module 3 SQL + transactions docs
- [x] 4. Backend auth
- [x] 5. Frontend shell
- [x] 6. Chessboard
- [x] 7. Multiplayer server
- [x] 8. Multiplayer client
- [x] 9. Archive / leaderboard
- [x] 10. Friends / notifications
- [x] 11. Puzzles
- [x] 12. Clubs
- [ ] 13. Bots + analysis (13a Stockfish + /analysis done; 13b Play vs Bots done; 13c review implemented, browser verification pending)
- [ ] 14. Tournaments + admin
- [ ] 15. Reporting, moderation and admin statistics implemented; browser verification pending
- [x] 16. Security and consistency audit, syllabus map, report pack and README
  - Fresh clone setup and HTTP checks passed on alternate ports. Browser UI
    verification remains pending. Audit findings are recorded in the report pack.
- [x] Three-check variant with server-tracked checks, reconnect and replay support.
- [x] Chess960 with server-generated starts, king-to-rook castling and replay.
- [x] Independent scrolling for the Variants options panel.

- [x] Courses catalog, enrollment, lesson progress, reviews and repeatable seed.
  Migration 017 matches the live schema. SQLite integrity and foreign-key checks
  passed. YouTube metadata verification runs when `npm --prefix server run courses:seed`
  is invoked. Network failures import with placeholder metadata and are reported
  as unverified. Rerun to fill missing metadata.
- [x] Forgot password with email 6-digit OTP verification (migration 018) and login success animation.


- [x] Removed the four approved Hindi course records and their course associations, preserving lessons and lesson progress. Updated the English course catalog and seed metadata handling. Temporary-copy removal and repeat seeding passed with mocked YouTube responses at 25 courses. Live import and link verification are left to the seed command.
