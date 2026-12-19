-- NOTE: SQLite is an embedded database and has NO DCL (GRANT/REVOKE) or DB-level roles.
-- In ChessDB, these exact authorization rules are enforced in the application layer using
-- `users.role` ('user', 'moderator', 'admin') and `requireRole` middleware (added in Phase 4).
-- This file illustrates the equivalent SQL DCL statements in MySQL/PostgreSQL.

-- 1. Create database roles
CREATE ROLE app_player;
CREATE ROLE app_moderator;
CREATE ROLE app_admin;

-- 2. Player role: read public tables/views, insert own games/moves/messages, no direct rating tampering
GRANT SELECT ON v_leaderboard TO app_player;
GRANT SELECT ON v_user_game_stats TO app_player;
GRANT SELECT (id, username, display_name, country_code, bio, title, streak_days, profile_views)
  ON users TO app_player;
GRANT SELECT, INSERT ON games TO app_player;
GRANT SELECT, INSERT ON moves TO app_player;
GRANT SELECT, INSERT ON reports TO app_player;

-- Restrict players from modifying ratings or staff_profiles directly
REVOKE INSERT, UPDATE, DELETE ON ratings FROM app_player;
REVOKE ALL ON staff_profiles FROM app_player;

-- 3. Moderator role: inherits player permissions + report review & account moderation
GRANT app_player TO app_moderator;
GRANT SELECT, UPDATE (status, reviewed_by, reviewed_at) ON reports TO app_moderator;
GRANT UPDATE (account_status) ON users TO app_moderator;

-- 4. Admin role: full privileges on application schema
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO app_admin;
