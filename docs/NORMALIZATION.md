Purpose: Analyzes functional dependencies, candidate keys, and normal forms (1NF–BCNF) across 6 ChessDB tables.
Includes step-by-step normalization walkthroughs and documents deliberate denormalizations with consistency strategies.

## Normal Form Analysis of 6 Core Tables

1. **`users`** (`id, username, email, password_hash, display_name, ..., avatar_url`)
   - *FDs*: `id -> all`; `username -> all`; `email -> all`
   - *Candidate Keys*: `{id}`, `{username}`, `{email}`
   - *1NF*: All columns hold atomic values (no repeating groups).
   - *Highest Normal Form*: **BCNF** (every non-trivial FD has a superkey on the LHS).

2. **`time_controls`** (`id, label, time_class, base_seconds, increment_seconds`)
   - *FDs*: `id -> all`; `(base_seconds, increment_seconds) -> all`
   - *Candidate Keys*: `{id}`, `{base_seconds, increment_seconds}`
   - *Highest Normal Form*: **BCNF** (both determinants are candidate keys; note `time_class` is derived by rule at creation, not stored as a separate lookup table).

3. **`ratings`** (`user_id, category, rating, rating_deviation, version, updated_at`)
   - *FDs*: `(user_id, category) -> rating, rating_deviation, version, updated_at`
   - *Candidate Key*: `{user_id, category}`
   - *Highest Normal Form*: **BCNF** (no partial dependencies on `user_id` or `category` alone; no transitive dependencies).

4. **`moves`** (`game_id, ply, san, uci, fen_after, time_spent_ms, classification, created_at`)
   - *FDs*: `(game_id, ply) -> san, uci, fen_after, time_spent_ms, classification, created_at`
   - *Candidate Key*: `{game_id, ply}`
   - *Highest Normal Form*: **BCNF** (every non-key attribute depends on the full composite key).

5. **`puzzle_themes`** (`puzzle_id, theme_id`)
   - *FDs*: None (all-key relation).
   - *Candidate Key*: `{puzzle_id, theme_id}`
   - *Highest Normal Form*: **BCNF** (trivially in BCNF).

6. **`tournaments`** (`id, title, format, time_control_id, is_rated, rating_min, rating_max, max_players, status, start_at, created_by`)
   - *FDs*: `id -> all`
   - *Candidate Key*: `{id}`
   - *Highest Normal Form*: **BCNF**.

---

## Normalization Walkthroughs (Teaching Examples: Bad Design -> Fixed)

### 1. 1NF Violation (Non-Atomic / Repeating Group)
- **Bad**: `puzzles_bad(id, fen, moves_uci, themes_csv)` where `themes_csv = 'fork,sacrifice'` (comma-separated list).
- **Problem**: Cannot index or join on individual themes without string splitting.
- **Lossless Fix**: Decompose into `puzzles(id, fen, moves_uci, ...)`, `themes(id, name)`, and `puzzle_themes(puzzle_id, theme_id)` (as implemented in `002_social_puzzles.sql`).

### 2. 2NF Violation (Partial Dependency on Composite PK)
- **Bad (teaching example)**: `club_members_bad(club_id, user_id, club_name, role, joined_at)` with PK `(club_id, user_id)`.
- **FD**: `club_id -> club_name` (depends on only part of the PK!).
- **Lossless Fix**: Decompose into `clubs(id, name, ...)` and `club_members(club_id, user_id, role, joined_at)` — joined losslessly on `club_id = clubs.id` (which is a superkey of `clubs`).

### 3. 3NF Violation (Transitive Dependency)
- **Bad (teaching example)**: `games_bad(id, time_control_id, tc_label, tc_base_seconds, ...)` with PK `id`.
- **FDs**: `id -> time_control_id` and `time_control_id -> tc_label, tc_base_seconds`.
- **Lossless Fix**: Decompose into `time_controls(id, label, base_seconds, ...)` and `games(id, time_control_id, ...)` — lossless join on `time_control_id`.

### 4. BCNF Violation (Determinant Not a Superkey)
- **Bad (teaching example)**: `coach_assignments(user_id, club_id, coach_room)` where a club only uses one `coach_room` (`coach_room -> club_id`), while `(user_id, club_id)` is a candidate key.
- **Problem**: `coach_room -> club_id` has a non-superkey LHS, causing update anomalies.
- **Lossless Fix**: Decompose into `room_clubs(coach_room, club_id)` and `user_rooms(user_id, coach_room)` — lossless because `coach_room` is the PK of `room_clubs`.

---

## Deliberate Denormalizations

| Column | Why Denormalized | Advantages | Disadvantages | Consistency Strategy |
|---|---|---|---|---|
| `games.current_fen` | Derivable by replaying `moves` from `initial_fen` | O(1) board load for active/archive games without replaying 80+ plies | Extra write on every move; risk of drift if updated separately | Updated inside the same SQLite transaction as `INSERT INTO moves` |
| `games.white_time_ms`, `black_time_ms` | Derivable from `base_seconds` + increments minus `SUM(moves.time_spent_ms)` | Instant clock state on reconnect or live broadcast | Must stay synced with `moves.time_spent_ms` | Updated atomically in the move-submission transaction |
| `users.streak_days` | Derivable from daily activity/game timestamps | Fast `/home` dashboard header without scanning history | Can become stale if a day is missed | Updated via service logic on daily activity/login and verified against `last_online_at` |
| `users.profile_views` | Counter instead of an event log table | Avoids storing millions of page-view rows | No per-viewer audit trail | Incremented atomically via `SET profile_views = profile_views + 1` |

## Courses

Course metadata is stored once in `courses`. The `course_lessons` junction
stores each lesson's position in a particular course, allowing lessons to be
reused without duplicating lesson details. Its key determines the position,
and a unique constraint prevents duplicate positions within a course.

`enrollments` and `course_reviews` each use `(user_id, course_id)` as a
composite key. A review's rating and text depend on that complete key.
Completion is derived in `v_course_completion` from `lesson_progress`,
avoiding a stored percentage that could drift.

The index `idx_course_lessons_lesson` supports reverse lookups by lesson ID.
On the migration test copy, `EXPLAIN QUERY PLAN SELECT course_id FROM
course_lessons WHERE lesson_id=?` reported a covering-index scan before
the index and a search using `idx_course_lessons_lesson` afterward.

