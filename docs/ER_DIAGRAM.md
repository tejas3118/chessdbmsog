Purpose: Visualizes the complete ChessDB database using an Entity-Relationship diagram across all 30 tables.
Explains core ER concepts (entities, attributes, cardinalities, EER constructs, and ER-to-relational reduction) with concrete schema examples.

## Complete ER Diagram

```mermaid
erDiagram
  users ||--o| staff_profiles : "specializes"
  users ||--|| user_preferences : "has"
  users ||--o{ sessions : "holds"
  users ||--|{ ratings : "has"
  users ||--o{ rating_history : "logs"
  users ||--o{ game_challenges : "creates"
  users ||--o{ user_awards : "earns"
  awards ||--o{ user_awards : "granted_in"

  bot_categories ||--|{ bots : "groups"
  time_controls ||--o{ games : "governs"
  time_controls ||--o{ game_challenges : "specifies"
  time_controls ||--o{ tournaments : "uses"

  users ||--o{ games : "plays_white"
  users ||--o{ games : "plays_black"
  bots ||--o{ games : "plays_bot"
  games ||--|{ moves : "contains"
  games ||--o| game_reviews : "reviewed_by"
  games ||--o{ rating_history : "triggers"
  games ||--o| game_challenges : "started_from"

  users ||--o{ friendships : "requests"
  users ||--o{ friendships : "receives"
  users ||--o{ notifications : "receives"
  users ||--o{ messages : "sends"
  users ||--o{ messages : "receives"

  puzzles ||--|{ puzzle_themes : "tagged"
  themes ||--|{ puzzle_themes : "tags"
  users ||--o{ puzzle_attempts : "attempts"
  puzzles ||--o{ puzzle_attempts : "attempted_in"

  users ||--o{ clubs : "owns"
  clubs ||--|{ club_members : "has"
  users ||--o{ club_members : "joins"
  clubs ||--o{ club_posts : "contains"
  users ||--o{ club_posts : "authors"
  clubs ||--o{ club_messages : "hosts_chat"
  users ||--o{ club_messages : "sends_chat"

  users ||--o{ tournaments : "creates"
  tournaments ||--o{ tournament_players : "enrolls"
  users ||--o{ tournament_players : "competes_in"
  games ||--o| tournament_games : "linked_to"
  tournament_players ||--o{ tournament_games : "plays_in"

  users ||--o{ reports : "files"
  users ||--o{ reports : "reported_in"
  users ||--o{ reports : "reviews"
  games ||--o{ reports : "evidences"
```

## ER Concepts in Our Design

- **Strong Entity Types**: `users`, `games`, `puzzles`, `clubs`, `tournaments`, `bots`, `time_controls`, `awards` — each has its own independent primary key (`id`).
- **Weak Entity Type**: `moves` — has no independent primary key; identified by `(game_id, ply)` where `game_id` is the identifying foreign key with `ON DELETE CASCADE`.
- **Attributes**:
  - *Simple*: `users.username`, `bots.elo`, `games.is_rated`.
  - *Composite (modeled atomically)*: `time_controls` decomposes a time control into `base_seconds` + `increment_seconds` (with `label`).
  - *Multivalued*: Puzzle themes (`puzzle_themes` junction table between `puzzles` and `themes`, since one puzzle can have many themes).
  - *Derived*: `v_user_game_stats` (view computing `wins`, `draws`, `losses`, `total` from `games`), `v_leaderboard` (view computing `rank` via `RANK()`).
- **Mapping Cardinalities**:
  - *1:1*: `users` — `user_preferences` (and `games` — `game_reviews`).
  - *1:N*: `users` — `sessions`, `games` — `moves`, `bot_categories` — `bots`.
  - *N:M*: `puzzles` — `themes` via `puzzle_themes`; `clubs` — `users` via `club_members`; `users` — `awards` via `user_awards`; `tournaments` — `users` via `tournament_players`.
- **Participation Constraints**:
  - *Total*: Every `user_preferences` row must participate with a `users` row (`user_id` PK+FK); every `moves` row must belong to a `games` row.
  - *Partial*: Not every `users` row has a `staff_profiles` row or `clubs` ownership; not every `games` row has a `game_reviews` row.
- **Specialization (EER)**: `users` -> `staff_profiles` (`user_id` PK+FK), storing staff-only `permissions` and `assigned_at` for `moderator`/`admin` users.
- **Generalization (EER)**: Human players (`users`) and AI bots (`bots`) are generalized as game participants in `games` (`white_user_id`, `black_user_id`, `bot_id` with a mutually-exclusive table `CHECK`).
- **Aggregation (EER)**: The `tournament_players` participation relationship (`(tournament_id, user_id)`) is aggregated so `tournament_games` references `(tournament_id, white_user_id)` and `(tournament_id, black_user_id)` via composite foreign keys.
- **Redundant Attribute Removed**: Stored `wins`, `draws`, `losses` counters on `ratings` were removed; instead they are derived on demand in `v_user_game_stats` to prevent counter drift.
- **ER Design Issues**:
  - *Entity vs. Attribute*: `time_controls` is an entity rather than inline attributes on `games` so formats (`1+0`, `10+0`) are reusable and normalized.
  - *Entity vs. Relationship*: `friendships` is an associative entity with `id`, `status`, and `created_at` rather than a bare M:N link, and `tournament_players` carries `score`, `tie_break`, `final_rank`.
- **ER-to-Relational Reduction Steps**:
  1. Strong entities -> tables with single-column PKs (`users`, `games`, `clubs`).
  2. Weak entity (`moves`) -> table with composite PK `(game_id, ply)` + `ON DELETE CASCADE`.
  3. 1:1 relationships (`user_preferences`, `game_reviews`) -> shared PK/FK on the dependent side.
  4. 1:N relationships (`sessions`, `bots`) -> FK placed on the `N` side.
  5. N:M relationships (`puzzle_themes`, `club_members`, `tournament_players`) -> associative tables with composite PKs.
  6. Specialization (`staff_profiles`) -> separate table sharing `user_id` PK/FK.

## Courses

```mermaid
erDiagram
  courses ||--o{ course_lessons : contains
  lessons ||--o{ course_lessons : appears_in
  users ||--o{ enrollments : enrolls
  courses ||--o{ enrollments : has
  users ||--o{ course_reviews : writes
  courses ||--o{ course_reviews : receives
  users ||--o{ lesson_progress : tracks
  lessons ||--o{ lesson_progress : records
```

`course_lessons` records lesson order within each course. Enrollment and review
rows use the user/course pair as their key. Review triggers require an enrollment.
The `v_course_completion` view derives each enrolled user's completion percentage
from the course's lessons and existing lesson progress.

