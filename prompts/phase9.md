Phase 9 only. The heavy lifting must be SQL (views, joins, window functions), not JavaScript loops.
Read PROJECT_RULES.md, docs/PROGRESS.md, docs/SAMPLE_QUERIES.sql, requirements/02_FEATURES/analysis.md (archive part) and compete.md (leaderboard part).

SERVER
- GET /api/games/archive?username=&time_class=&result=win|loss|draw&opponent=&cursor=&limit=20: keyset pagination on (started_at,id); returns opponent info and the result from the requested user's point of view; includes bot games.
- GET /api/leaderboard?category=&scope=global|country|friends&country=&limit=50: built on v_leaderboard; friends scope uses friendships (include the caller); also returns the caller's own rank even when outside the top N (window function/CTE); each row has wins/draws/losses from v_user_game_stats.
- GET /api/users/:username/rating-history?category= (series for a chart).
- GET /api/users/:username/stats: W/D/L per time class, current and longest streak (gaps-and-islands SQL), average game length, most played first-3-plies pattern, all in SQL.
- If EXPLAIN QUERY PLAN shows a full scan on these queries, add indexes in a NEW migration 004_*.sql; record the before/after plans in docs/SCHEMA_NOTES.md (create it if missing).
CLIENT
- /games/archive (filters, load more), Profile upgrades (rating line chart, W/D/L bar, recent games, streaks), /leaderboard (category tabs, global/country/friends toggle, current user highlighted), /game/:id/replay (board + move list with arrow keys, autoplay, flip, download PGN, copy FEN). Enable the Review button from phase 8.

TESTS: archive pages have no duplicates; leaderboard ties rank equally; friends scope excludes non-friends; stats match hand-computed numbers on the seed.

DONE WHEN: everything works in the browser with seed data and real phase 8 games; tests pass. Update docs/PROGRESS.md. Do not start phase 10.