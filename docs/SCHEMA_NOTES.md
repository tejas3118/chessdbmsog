Purpose: Records EXPLAIN QUERY PLAN before/after results for Phase 9 queries and the resulting indexes in 004_archive_indexes.sql.

## 1. Game Archive Keyset Pagination (`GET /api/games/archive`)
Query:
```sql
SELECT g.id, g.started_at
FROM games g
JOIN time_controls tc ON tc.id = g.time_control_id
WHERE g.status = 'finished' AND (g.white_user_id = ? OR g.black_user_id = ?)
ORDER BY g.started_at DESC, g.id DESC
LIMIT 21;
```
- **Before (`001_core.sql` only)**:
  - `SEARCH g USING INDEX idx_games_status (status=?)`
  - `SEARCH tc USING INTEGER PRIMARY KEY (rowid=?)`
  - `USE TEMP B-TREE FOR ORDER BY`
- **Index Added (`004_archive_indexes.sql`)**:
  - `CREATE INDEX idx_games_status_started_id ON games(status, started_at DESC, id DESC);`
- **After**:
  - `SEARCH g USING INDEX idx_games_status_started_id (status=?)`
  - `SEARCH tc USING INTEGER PRIMARY KEY (rowid=?)`
  - *(Temp B-tree sort eliminated)*

## 2. Rating History Series (`GET /api/users/:username/rating-history`)
Query:
```sql
SELECT id, category, rating_after
FROM rating_history
WHERE user_id = ? AND category = ?
ORDER BY id ASC;
```
- **Before (`001_core.sql` only)**:
  - `SCAN rating_history` *(full table scan)*
- **Index Added (`004_archive_indexes.sql`)**:
  - `CREATE INDEX idx_rating_history_user_cat ON rating_history(user_id, category, id);`
- **After**:
  - `SEARCH rating_history USING INDEX idx_rating_history_user_cat (user_id=? AND category=?)`

## 3. Leaderboard (`GET /api/leaderboard`)
- Built on `v_leaderboard`, which already uses `SEARCH r USING INDEX idx_ratings_cat_rating (category=?)` and `SEARCH u USING INTEGER PRIMARY KEY (rowid=?)`. No new index needed.
