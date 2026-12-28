Purpose: Documents the relational schema notation R(A, B, ...) for every ChessDB table with keys and constraints.
Explains relational key types and entity/referential integrity rules enforced in SQLite.

## Relation Schemas

*(Notation: **PK** = Primary Key, *FK* = Foreign Key, `CK` = Candidate Key)*

### Core (`001_core.sql`)
- `users(**id**, username [CK], email [CK], password_hash, display_name, country_code, bio, avatar_url, title, role, account_status, streak_days, profile_views, created_at, last_online_at)`
- `staff_profiles(**user_id** [*FK* -> users.id], permissions, assigned_at)`
- `sessions(**id**, *user_id* -> users.id, token_hash [CK], device_info, created_at, expires_at, revoked_at)`
- `user_preferences(**user_id** [*FK* -> users.id], board_theme, piece_set, coordinates, piece_notation, animation_speed, sound_theme, show_legal_moves, highlight_last_move, play_sounds, sound_volume, allow_premoves, auto_queen, white_always_on_bottom)`
- `time_controls(**id**, label, time_class, base_seconds [CK pair], increment_seconds [CK pair])`
- `ratings(**user_id** [*FK* -> users.id], **category**, rating, rating_deviation, version, updated_at)`
- `rating_history(**id**, *user_id* -> users.id, category, rating_before, rating_after, *game_id* -> games.id, recorded_at)`
- `bot_categories(**id**, name [CK])`
- `bots(**id**, *category_id* -> bot_categories.id, name [CK], elo, personality_quote)`
- `games(**id**, *white_user_id* -> users.id, *black_user_id* -> users.id, *bot_id* -> bots.id, *time_control_id* -> time_controls.id, is_rated, status, result, termination, initial_fen, current_fen, pgn, white_time_ms, black_time_ms, last_move_at, started_at, ended_at, version)`
- `moves(**game_id** [*FK* -> games.id], **ply**, san, uci, fen_after, time_spent_ms, classification, created_at)`
- `game_reviews(**game_id** [*FK* -> games.id], white_accuracy, black_accuracy, eval_series, created_at)`
- `game_challenges(**id**, *creator_id* -> users.id, *target_user_id* -> users.id, *time_control_id* -> time_controls.id, is_rated, color_preference, rating_min, rating_max, status, link_token [CK], *game_id* -> games.id, created_at, expires_at)`
- `awards(**id**, code [CK], name, description)`
- `user_awards(**user_id** [*FK* -> users.id], **award_id** [*FK* -> awards.id], earned_at)`

### Social & Puzzles (`002_social_puzzles.sql`)
- `friendships(**id**, *requester_id* -> users.id, *addressee_id* -> users.id, status, created_at)` — *CK: `(MIN(requester_id, addressee_id), MAX(requester_id, addressee_id))`*
- `notifications(**id**, *user_id* -> users.id, type, payload, is_read, created_at)`
- `messages(**id**, *sender_id* -> users.id, *recipient_id* -> users.id, body, read_at, created_at)`
- `puzzles(**id**, fen, moves_uci, rating, rating_deviation, popularity, nb_plays, daily_date [CK])`
- `themes(**id**, name [CK])`
- `puzzle_themes(**puzzle_id** [*FK* -> puzzles.id], **theme_id** [*FK* -> themes.id])`
- `puzzle_attempts(**id**, *user_id* -> users.id, *puzzle_id* -> puzzles.id, solved, used_hint, time_ms, rating_before, rating_after, attempted_at)`
- `clubs(**id**, slug [CK], name [CK], description, country_code, emblem_url, *owner_id* -> users.id, created_at)`
- `club_members(**club_id** [*FK* -> clubs.id], **user_id** [*FK* -> users.id], role, joined_at)`
- `club_posts(**id**, *club_id* -> clubs.id, *author_id* -> users.id, body, created_at)`
- `club_messages(**id**, *club_id* -> clubs.id, *sender_id* -> users.id, body, created_at)`

### Compete & Moderation (`003_compete_moderation.sql`)
- `tournaments(**id**, title, format, *time_control_id* -> time_controls.id, is_rated, rating_min, rating_max, max_players, status, start_at, *created_by* -> users.id)`
- `tournament_players(**tournament_id** [*FK* -> tournaments.id], **user_id** [*FK* -> users.id], score, tie_break, final_rank, withdrawn)`
- `tournament_games(**game_id** [*FK* -> games.id], *tournament_id*, round, *white_user_id*, *black_user_id*)` — *Composite FKs `(tournament_id, white_user_id)` and `(tournament_id, black_user_id)` -> `tournament_players`*
- `reports(**id**, *reporter_id* -> users.id, *reported_id* -> users.id, *game_id* -> games.id, reason, details, status, *reviewed_by* -> users.id, created_at, reviewed_at)`

---

## Keys (with Concrete Examples)

- **Superkey**: Any superset of a candidate key that uniquely identifies a tuple — e.g., `(id, email)` or `(username, created_at)` on `users`.
- **Candidate Key**: Minimal superkey with no redundant attributes — e.g., `id`, `username`, and `email` on `users`; `(base_seconds, increment_seconds)` on `time_controls`.
- **Primary Key (PK)**: The chosen candidate key — e.g., `users.id`, `puzzles.id`, `moves(game_id, ply)`.
- **Alternate Key**: Candidate keys not chosen as PK — e.g., `users.username`, `users.email`, `clubs.slug`, `awards.code`.
- **Composite Key**: Key spanning 2+ attributes — e.g., `ratings(user_id, category)`, `moves(game_id, ply)`, `tournament_players(tournament_id, user_id)`.
- **Foreign Key (FK)**: Attribute(s) referencing a PK/unique key in another (or same) relation — e.g., `games.time_control_id -> time_controls.id`, and composite FK `tournament_games(tournament_id, white_user_id) -> tournament_players(tournament_id, user_id)`.

---

## Domain & Integrity Rules

- **Domain Integrity**: Enforced via `NOT NULL`, `CHECK` constraints (e.g., `users.role IN ('user','moderator','admin')`, `games.result IN ('1-0','0-1','1/2-1/2')`, `json_valid(payload)`), and `COLLATE NOCASE` on `users.username`.
- **Entity Integrity**: Every table has a `PRIMARY KEY` (`INTEGER PRIMARY KEY` or composite PK) ensuring no PK attribute is `NULL` or duplicated.
- **Referential Integrity (`ON DELETE` Choices)**:
  - `ON DELETE CASCADE`: Dependent/weak child rows (`sessions`, `user_preferences`, `ratings`, `moves`, `game_reviews`, `puzzle_themes`, `club_members`, `tournament_players`) are removed automatically when their parent is deleted.
  - `ON DELETE SET NULL`: Historical logs (`rating_history.game_id`, `reports.game_id`) preserve audit records even if a referenced game is deleted.
  - `RESTRICT` (SQLite default): Reference/parent rows (`time_controls`, `bots`, `clubs.owner_id`, `games.white_user_id`) cannot be deleted while active child rows reference them.
