# Database Entities (Running Capture)

Evidence tags on fields: `[OBSERVED]` (visible on UI) | `[INFERRED]` (recommended for our implementation).

## 1. User, Profile & Auth (`Credentials`, `Session`, `Settings`)
- **Used in**: All pages (`/home`, `/member/{username}`, `/settings/*`)
- **Fields (User/Profile)**:
  - `id` (UUID / BigInt, PK) `[INFERRED]`
  - `username` (String, unique) `[OBSERVED]`
  - `display_name` (String) `[OBSERVED]`
  - `title` (Enum: `GM`, `IM`, `FM`, `NM`, `WGM`, `WIM`, `null`) `[OBSERVED]`
  - `avatar_url`, `country_code`, `flair`, `bio_status` `[OBSERVED]`
  - `joined_date`, `last_online_at`, `profile_views`, `streak_days` `[OBSERVED]`
  - `total_games`, `total_puzzles`, `total_lessons` `[OBSERVED]`
  - `account_status` (Enum: `active`, `closed`, `banned_fair_play`) `[OBSERVED]`
- **Fields (Credentials / Auth)**:
  - `user_id` (PK, FK -> User.id) `[INFERRED]`
  - `email` (String, unique) `[OBSERVED]`
  - `password_hash` (String) `[INFERRED]`
  - `two_factor_enabled` (Boolean) `[OBSERVED]`
  - `oauth_providers` (JSON/Table: `google`, `facebook`, `apple`, `twitch`, `discord`, `linkedin`) `[OBSERVED]`
- **Fields (Session)**:
  - `id` (PK), `user_id` (FK), `token_hash`, `device_info`, `expires_at`, `revoked_at` (supports `Log Out on All Devices` `[OBSERVED]`) `[INFERRED]`
- **Fields (UserBoardPreferences / Settings)**:
  - `user_id` (PK/FK), `piece_theme`, `board_theme`, `coordinates_mode`, `notation_type`, `move_classification_style`, `animation_speed`, `move_method`, `sound_theme`, `show_legal_moves`, `highlight_last_move`, `play_sounds`, `white_always_on_bottom`, `notification_prefs` (JSON), `privacy_prefs` (JSON) `[OBSERVED]`

## 2. Rating & RatingHistory
- **Used in**: `/home`, `/play/online`, `/puzzles`, `/leaderboard`, `/member/{username}`
- **Relationships**: `User` 1:N `Rating`; `Rating` 1:N `RatingHistory`
- **Fields (Rating)**: `id` (PK), `user_id` (FK), `mode` (`rapid|blitz|bullet|daily|daily_960|live_960|puzzles|puzzle_battle`), `rating` (Int), `rating_delta` (Int), `wins` (Int), `draws` (Int), `losses` (Int), `rating_deviation` (Float `[INFERRED]`), `updated_at` `[OBSERVED]`
- **Fields (RatingHistory)**: `id` (PK), `user_id` (FK), `mode`, `rating_before`, `rating_after`, `game_id` (FK, nullable), `recorded_at` `[INFERRED]`

## 3. TimeControl & GameChallenge
- **Fields (TimeControl)**: `id` (PK), `label`, `category` (`bullet|blitz|rapid|daily|untimed|custom`), `base_seconds`, `increment_seconds` `[OBSERVED]`
- **Fields (GameChallenge)**: `id` (PK), `creator_user_id` (FK), `target_user_id` (FK, nullable), `opponent_type` (`random|friend|search|link`), `variant_type`, `time_control_id` (FK), `is_rated` (Bool), `color_preference` (`white|black|random`, nullable when rated), `rating_min_offset`, `rating_max_offset`, `challenge_link_token` `[OBSERVED]`

## 4. Game, Move & GameReview
- **Relationships**: `User` 1:N `Game`; `Game` 1:N `Move`; `Game` 1:1 `GameReview`
- **Fields (Game)**: `id` (PK), `white_user_id` (FK, nullable), `black_user_id` (FK, nullable), `bot_id` (FK, nullable), `tournament_id` (FK, nullable), `time_control_id` (FK), `variant`, `pgn`, `fen_final`, `result` (`1-0|0-1|1/2-1/2|aborted`), `termination_reason`, `played_at` `[OBSERVED]`/`[INFERRED]`
- **Fields (Move)**: `id` (PK), `game_id` (FK), `ply_number`, `san`, `time_spent_ms` `[OBSERVED]`
- **Fields (GameReview)**: `game_id` (PK/FK), `white_accuracy`, `black_accuracy`, `white_game_rating`, `black_game_rating`, `eval_series`, `phase_stats`, `move_classifications` (11 tiers) `[OBSERVED]`

## 5. Bot & BotCategory
- **Fields (BotCategory)**: `id`, `name`, `bot_count` `[OBSERVED]`
- **Fields (Bot)**: `id`, `category_id` (FK), `name`, `elo`, `avatar_url`, `personality_quote` `[OBSERVED]`

## 6. Puzzle, PuzzleAttempt & PuzzleRushRun
- **Fields (Puzzle)**: `id` (PK), `fen`, `solution_uci`, `rating`, `title`, `themes`, `daily_date`, `solve_count` `[OBSERVED]`/`[INFERRED]`
- **Fields (PuzzleAttempt)**: `id` (PK), `user_id` (FK), `puzzle_id` (FK), `solved`, `time_seconds`, `used_hint`, `rating_after` `[OBSERVED]`
- **Fields (PuzzleRushRun)**: `id` (PK), `user_id` (FK), `mode` (`3min|5min|survival`), `score`, `strikes_used`, `played_at` `[OBSERVED]`

## 7. Course, Lesson, LessonProgress & Opening
- **Fields (Course/Lesson)**: `id` (PK), `slug`, `title`, `description`, `category`, `level`, `theme`, `instructor_name`, `challenge_total`, `release_date` `[OBSERVED]`
- **Fields (LessonProgress)**: `user_id` (FK), `lesson_id` (FK), `challenge_index`, `completed`, `updated_at` `[OBSERVED]`
- **Fields (Opening)**: `id` (PK), `eco_code`, `name`, `pgn_moves` `[INFERRED]`

## 8. Compete: Tournament, TournamentPlayer, LeagueDivision, LeagueStanding
- **Fields (Tournament)**: `id` (PK), `slug`, `title`, `format` (`arena|swiss|daily`), `director_user_id` (FK), `time_control_id` (FK), `is_rated`, `rating_min`, `rating_max`, `max_players`, `no_vacation`, `status` (`upcoming|in_progress|completed`), `start_at`, `duration_minutes`, `tie_break_rule` `[OBSERVED]`
- **Fields (TournamentPlayer)**: `tournament_id` (FK), `user_id` (FK), `score`, `tie_break_score`, `rank`, `withdrawn` (Bool) `[OBSERVED]`
- **Fields (LeagueDivision)**: `id` (PK, e.g. `L3srbPJ98sp`), `tier` (`wood|stone|bronze|silver|crystal|elite|champion|legend`), `week_start`, `week_end` `[OBSERVED]`
- **Fields (LeagueStanding)**: `division_id` (FK), `user_id` (FK), `trophies`, `rank` `[OBSERVED]`

## 9. Social: Friendship, Club, ClubMember, Forum, Message, Notification, Award, ActivityPost
- **Friendship**: `user_id`, `friend_id`, `status` (`pending|accepted`), `created_at` `[INFERRED]`
- **Club**: `id` (PK), `slug`, `name`, `country_code`, `description`, `member_count` `[OBSERVED]`
- **ClubMember**: `club_id` (FK), `user_id` (FK), `role` (`super_admin|admin|coordinator|member`), `joined_at` `[OBSERVED]`
- **ForumCategory / ForumTopic / ForumPost**: `category_id`, `topic_id`, `author_id`, `title`, `body_html`, `post_index`, `upvote_count`, `created_at` `[OBSERVED]`
- **Message / Conversation**: `id`, `sender_id`, `recipient_id`, `body`, `read_at`, `created_at` `[INFERRED]`
- **Notification**: `id`, `user_id`, `type`, `payload`, `is_read`, `created_at` `[INFERRED]`
- **Award / UserAward**: `id`, `name`, `icon_url`, `earned_at` `[OBSERVED]`
- **ActivityPost**: `id`, `author_id`, `content`, `created_at` `[OBSERVED]`

## 10. Content, Subscriptions & Moderation
- **Article**: `id` (PK), `slug`, `title`, `excerpt`, `body_html`, `category`, `language`, `author_id`, `thumbnail_url`, `publish_date` `[OBSERVED]`
- **BroadcastEvent**: `id` (PK), `slug`, `title`, `format`, `status`, `start_date`, `end_date` `[OBSERVED]`
- **SubscriptionPlan / Subscription / Payment**: `plan_tier` (`free|gold|platinum|diamond|family`), `billing_cycle` (`monthly|yearly`), `trial_ends_at`, `status`, `amount`, `currency` `[OBSERVED]`
- **ModerationReport**: `id` (PK), `reporter_user_id` (FK), `reported_user_id` (FK), `reason`, `game_id` (FK, nullable), `status` (`queued|reviewed|actioned|dismissed`), `created_at` `[OBSERVED]`

---

## Draft ER Summary
- `User` 1:1 `Credentials`, 1:1 `UserBoardPreferences`, 1:N `Session`, 1:N `Rating`, 1:N `RatingHistory`
- `User` 1:N `Game` (as `white_user_id` or `black_user_id`), `Game` 1:N `Move`, `Game` 1:1 `GameReview`
- `User` N:M `User` via `Friendship`; `User` N:M `Club` via `ClubMember`; `User` N:M `Tournament` via `TournamentPlayer`
- `User` 1:N `PuzzleAttempt`, 1:N `PuzzleRushRun`, 1:N `LessonProgress`, 1:N `LeagueStanding`, 1:N `ModerationReport`

## Enums Summary
- `TimeClass`: `bullet | blitz | rapid | daily | untimed | custom`
- `GameResult`: `1-0 | 0-1 | 1/2-1/2 | aborted`
- `TerminationReason`: `checkmate | resignation | timeout | aborted | stalemate | draw_agreement | insufficient_material | repetition | fifty_move`
- `MoveClassification`: `brilliant | great | tricky | book | best | excellent | good | inaccuracy | mistake | miss | blunder`
- `TournamentFormat`: `arena | swiss | daily`
- `LeagueTier`: `wood | stone | bronze | silver | crystal | elite | champion | legend`
- `ClubRole`: `super_admin | admin | coordinator | member`
- `SubscriptionTier`: `free | gold | platinum | diamond | family`
