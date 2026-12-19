Purpose: Documents all 3 SQLite triggers in ChessDB (event, timing, action, rationale).
Includes a concrete demo statement and observed effect for each trigger.

## 1. `trg_users_after_insert`
- **Table**: `users`
- **Timing & Event**: `AFTER INSERT`
- **Action**: Inserts 4 default `ratings` rows (`bullet`, `blitz`, `rapid`, `puzzle` at 1200) and 1 default `user_preferences` row for `NEW.id`.
- **Why**: Guarantees every new user immediately has valid rating and preference records without duplicating initialization logic across application paths.
- **Demo**:
  ```sql
  INSERT INTO users (username, email, password_hash, display_name)
  VALUES ('newplayer', 'new@chessdb.local', 'hash', 'New Player');
  ```
- **Observed Effect**: `SELECT COUNT(*) FROM ratings WHERE user_id = last_insert_rowid()` returns `4`; `SELECT board_theme FROM user_preferences WHERE user_id = last_insert_rowid()` returns `'green'`.

## 2. `trg_moves_before_insert`
- **Table**: `moves`
- **Timing & Event**: `BEFORE INSERT`
- **Action**: Checks `(SELECT status FROM games WHERE id = NEW.game_id) <> 'active'` and calls `RAISE(ABORT, 'Cannot insert move into non-active game')`.
- **Why**: Enforces game-state immutability at the database layer so finished or aborted games can never have moves appended even if an application bug attempts it.
- **Demo**:
  ```sql
  INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms)
  VALUES (1, 999, 'e4', 'e2e4', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 500);
  ```
- **Observed Effect**: When game `1` has `status = 'finished'`, SQLite aborts the `INSERT` with `SqliteError: Cannot insert move into non-active game`.

## 3. `trg_clubs_after_insert`
- **Table**: `clubs`
- **Timing & Event**: `AFTER INSERT`
- **Action**: Inserts `(NEW.id, NEW.owner_id, 'owner')` into `club_members`.
- **Why**: Guarantees every newly created club always has its creator registered as `owner` in `club_members` atomically.
- **Demo**:
  ```sql
  INSERT INTO clubs (slug, name, description, owner_id)
  VALUES ('endgame-study', 'Endgame Study', 'Rook endgames', 4);
  ```
- **Observed Effect**: `SELECT role FROM club_members WHERE club_id = last_insert_rowid() AND user_id = 4` immediately returns `'owner'`.
