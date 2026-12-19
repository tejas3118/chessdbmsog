-- ChessDB Module 3 Sample Queries (30 queries)
-- Executed inside a rolled-back transaction via `npm run db:queries`.

-- ============================================================================
-- 1. DDL and data types
-- ============================================================================

-- 1.
-- Q: How can we inspect the schema and SQLite storage types of the users table?
PRAGMA table_info(users);

-- 2.
-- Q: How do we list all tables, views, triggers, and indexes in the database?
SELECT type, name
FROM sqlite_master
WHERE type IN ('table', 'view', 'trigger', 'index')
  AND name NOT LIKE 'sqlite_%'
ORDER BY type, name;

-- ============================================================================
-- 2. Basic query structure
-- ============================================================================

-- 3.
-- Q: How do we retrieve all active users ordered by their login streak descending?
SELECT id, username, display_name, streak_days
FROM users
WHERE account_status = 'active'
ORDER BY streak_days DESC, username ASC;

-- 4.
-- Q: How do we find all rapid time controls using pattern matching on labels?
SELECT id, label, base_seconds, increment_seconds
FROM time_controls
WHERE time_class = 'rapid' AND label LIKE '%min%';

-- 5.
-- Q: How do we paginate the top 5 highest-rated bots?
SELECT id, name, elo
FROM bots
ORDER BY elo DESC
LIMIT 5;

-- ============================================================================
-- 3. Set operations (UNION, INTERSECT, EXCEPT)
-- ============================================================================

-- 6.
-- Q: Which users have participated in at least one game as either White or Black (UNION)?
SELECT white_user_id AS user_id FROM games WHERE white_user_id IS NOT NULL
UNION
SELECT black_user_id AS user_id FROM games WHERE black_user_id IS NOT NULL
ORDER BY user_id;

-- 7.
-- Q: Which users both own a club and have earned at least one award (INTERSECT)?
SELECT owner_id AS user_id FROM clubs
INTERSECT
SELECT user_id FROM user_awards
ORDER BY user_id;

-- 8.
-- Q: Which users have not joined any club yet (EXCEPT)?
SELECT id AS user_id FROM users
EXCEPT
SELECT user_id FROM club_members
ORDER BY user_id;

-- ============================================================================
-- 4. NULL handling (IS NULL, COALESCE, three-valued logic)
-- ============================================================================

-- 9.
-- Q: How do we list all bot games where white_user_id or black_user_id is NULL?
SELECT id, white_user_id, black_user_id, bot_id, result
FROM games
WHERE bot_id IS NOT NULL
  AND (white_user_id IS NULL OR black_user_id IS NULL);

-- 10.
-- Q: How do we substitute a default label when a user's chess title is NULL?
SELECT username, COALESCE(title, 'Untitled') AS display_title
FROM users
ORDER BY id;

-- 11.
-- Q: Why does `title = NULL` return 0 rows in SQL three-valued logic (TRUE/FALSE/UNKNOWN)?
SELECT id, username
FROM users
WHERE title = NULL;

-- ============================================================================
-- 5. Aggregates (GROUP BY, HAVING)
-- ============================================================================

-- 12.
-- Q: How many games were played in each time class and what is the average total plies?
SELECT tc.time_class, COUNT(g.id) AS total_games
FROM games g
JOIN time_controls tc ON tc.id = g.time_control_id
GROUP BY tc.time_class
ORDER BY total_games DESC;

-- 13.
-- Q: Which clubs have at least 4 members (GROUP BY with HAVING)?
SELECT c.name, COUNT(cm.user_id) AS member_count
FROM clubs c
JOIN club_members cm ON cm.club_id = c.id
GROUP BY c.id, c.name
HAVING COUNT(cm.user_id) >= 4
ORDER BY member_count DESC;

-- 14.
-- Q: What is the average, min, and max puzzle rating per theme?
SELECT t.name AS theme, COUNT(pt.puzzle_id) AS puzzle_cnt,
       ROUND(AVG(p.rating), 1) AS avg_rating, MIN(p.rating) AS min_rating, MAX(p.rating) AS max_rating
FROM themes t
JOIN puzzle_themes pt ON pt.theme_id = t.id
JOIN puzzles p ON p.id = pt.puzzle_id
GROUP BY t.id, t.name
ORDER BY avg_rating DESC;

-- ============================================================================
-- 6. Nested subqueries (IN, EXISTS, NOT EXISTS, correlated, scalar, derived table)
-- ============================================================================

-- 15.
-- Q: Which users own a club (IN subquery)?
SELECT id, username
FROM users
WHERE id IN (SELECT owner_id FROM clubs)
ORDER BY id;

-- 16.
-- Q: Which users have earned at least one award (EXISTS)?
SELECT u.id, u.username
FROM users u
WHERE EXISTS (
  SELECT 1 FROM user_awards ua WHERE ua.user_id = u.id
)
ORDER BY u.id;

-- 17.
-- Q: Which puzzles have never been attempted by any user (NOT EXISTS)?
SELECT p.id, p.rating
FROM puzzles p
WHERE NOT EXISTS (
  SELECT 1 FROM puzzle_attempts pa WHERE pa.puzzle_id = p.id
)
ORDER BY p.id;

-- 18.
-- Q: Which users have a rapid rating strictly above the average rapid rating (scalar subquery)?
SELECT u.username, r.rating
FROM users u
JOIN ratings r ON r.user_id = u.id AND r.category = 'rapid'
WHERE r.rating > (SELECT AVG(rating) FROM ratings WHERE category = 'rapid')
ORDER BY r.rating DESC;

-- 19.
-- Q: For each user, how many total moves have they played as White (correlated subquery)?
SELECT u.username,
       (SELECT COUNT(*)
        FROM moves m
        JOIN games g ON g.id = m.game_id
        WHERE g.white_user_id = u.id AND m.ply % 2 = 1) AS white_plies
FROM users u
ORDER BY white_plies DESC
LIMIT 5;

-- 20.
-- Q: Which games lasted longer than the average game length (derived table)?
SELECT g_len.game_id, g_len.ply_count
FROM (
  SELECT game_id, COUNT(*) AS ply_count
  FROM moves
  GROUP BY game_id
) AS g_len
WHERE g_len.ply_count > (
  SELECT AVG(cnt) FROM (SELECT COUNT(*) AS cnt FROM moves GROUP BY game_id)
)
ORDER BY g_len.ply_count DESC
LIMIT 5;

-- ============================================================================
-- 7. Database modification (INSERT..SELECT, UPDATE with subquery, DELETE cascade)
-- ============================================================================

-- 21.
-- Q: How can we award 'ten_games' to all users who completed >= 10 games (INSERT..SELECT)?
INSERT OR IGNORE INTO user_awards (user_id, award_id)
SELECT s.user_id, (SELECT id FROM awards WHERE code = 'ten_games')
FROM (
  SELECT user_id, SUM(total) AS games_played
  FROM v_user_game_stats
  GROUP BY user_id
) s
WHERE s.games_played >= 10;

-- 22.
-- Q: How do we update a user's bio using a scalar subquery for their current rapid rating?
UPDATE users
SET bio = 'Rapid rating: ' || (
  SELECT rating FROM ratings WHERE user_id = users.id AND category = 'rapid'
)
WHERE username = 'alice';

-- 23.
-- Q: How does deleting a club cascade to club_members and club_posts?
DELETE FROM clubs WHERE slug = 'blitz-arena';

-- ============================================================================
-- 8. Views (create, query, why some views are not updatable)
-- ============================================================================

-- 24.
-- Q: How do we create a view summarizing each club's member and post counts?
CREATE TEMP VIEW v_club_summary AS
SELECT c.id, c.name,
       COUNT(DISTINCT cm.user_id) AS members_cnt,
       COUNT(DISTINCT cp.id) AS posts_cnt
FROM clubs c
LEFT JOIN club_members cm ON cm.club_id = c.id
LEFT JOIN club_posts cp ON cp.club_id = c.id
GROUP BY c.id, c.name;

-- 25.
-- Q: How do we query the existing derived stats view v_user_game_stats?
SELECT u.username, s.time_class, s.wins, s.draws, s.losses, s.total
FROM v_user_game_stats s
JOIN users u ON u.id = s.user_id
ORDER BY s.total DESC, u.username
LIMIT 8;

-- 26.
-- Q: Why are views like v_user_game_stats and v_leaderboard not directly updatable?
-- Because they use GROUP BY, aggregate functions (SUM, COUNT), JOINs, and window functions (RANK);
-- there is no 1:1 mapping from a view row back to a single base-table row.
SELECT category, username, rating, rank
FROM v_leaderboard
WHERE category = 'rapid'
ORDER BY rank, username
LIMIT 5;

-- ============================================================================
-- 9. Window functions (RANK, LAG) and CTE
-- ============================================================================

-- 27.
-- Q: How do we rank users within each rating category using RANK()?
SELECT category, user_id, rating,
       RANK() OVER (PARTITION BY category ORDER BY rating DESC) AS cat_rank
FROM ratings
WHERE category IN ('bullet', 'blitz', 'rapid')
ORDER BY category, cat_rank
LIMIT 9;

-- 28.
-- Q: How do we compare each rating_history entry against the player's previous rating using LAG()?
SELECT user_id, category, recorded_at, rating_before, rating_after,
       LAG(rating_after) OVER (PARTITION BY user_id, category ORDER BY id) AS prev_recorded_after
FROM rating_history
ORDER BY user_id, category, id
LIMIT 8;

-- 29.
-- Q: How do we compute a player's win rate per time class using a CTE?
WITH PlayerTotals AS (
  SELECT user_id, time_class, wins, total
  FROM v_user_game_stats
  WHERE total > 0
)
SELECT u.username, pt.time_class, pt.wins, pt.total,
       ROUND(100.0 * pt.wins / pt.total, 1) AS win_pct
FROM PlayerTotals pt
JOIN users u ON u.id = pt.user_id
ORDER BY win_pct DESC, pt.total DESC
LIMIT 8;

-- 30.
-- Q: How do we find the top 3 most active users across all games using a CTE + DENSE_RANK()?
WITH GameCounts AS (
  SELECT user_id, SUM(total) AS total_games
  FROM v_user_game_stats
  GROUP BY user_id
)
SELECT u.username, gc.total_games,
       DENSE_RANK() OVER (ORDER BY gc.total_games DESC) AS activity_rank
FROM GameCounts gc
JOIN users u ON u.id = gc.user_id
ORDER BY activity_rank, u.username
LIMIT 5;
