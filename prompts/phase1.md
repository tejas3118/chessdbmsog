Phase 1 only: schema + migration runner + constraint tests. No seeds, no docs, no routes.
Read PROJECT_RULES.md and requirements/03_DB_ENTITIES.md first.

SETUP: server/package.json ("type":"module") deps better-sqlite3 dotenv bcryptjs; dev vitest. Scripts: db:migrate, db:seed, db:reset (delete DB file, migrate, seed), db:check, test. Create src/config/env.js, src/db/connection.js (singleton, the two PRAGMAs), src/db/migrate.js (applies migrations/*.sql in order, tracks them in schema_migrations, each file in one transaction, idempotent). db:seed may be a stub for now. db:check runs PRAGMA integrity_check + foreign_key_check and prints OK or the problems.

001_core.sql (all columns NOT NULL unless marked "null"; add created_at/updated_at defaults where natural)
- users: id PK, username UNIQUE COLLATE NOCASE, email UNIQUE, password_hash, display_name, country_code null, bio null, title null CHECK IN(GM,IM,FM,NM,WGM,WIM), role CHECK IN(user,moderator,admin) default user, account_status CHECK IN(active,closed,banned) default active, streak_days default 0, profile_views default 0, created_at, last_online_at null
- staff_profiles (specialization of users): user_id PK FK, permissions, assigned_at
- sessions: id PK, user_id FK CASCADE, token_hash UNIQUE, device_info null, created_at, expires_at, revoked_at null
- user_preferences: user_id PK FK, board_theme, piece_set, coordinates CHECK IN(none,inside,outside), piece_notation CHECK IN(text,figurine), animation_speed, sound_theme, show_legal_moves, highlight_last_move, play_sounds, white_always_on_bottom
- time_controls: id PK, label, time_class CHECK IN(bullet,blitz,rapid), base_seconds, increment_seconds, UNIQUE(base_seconds,increment_seconds)
- ratings: user_id FK, category CHECK IN(bullet,blitz,rapid,puzzle), rating default 1200, rating_deviation default 350, version default 0, updated_at, PK(user_id,category)
- rating_history: id PK, user_id FK, category, rating_before, rating_after, game_id null FK, recorded_at
- bot_categories: id PK, name UNIQUE. bots: id PK, category_id FK, name UNIQUE, elo, personality_quote null
- games: id PK, white_user_id null FK, black_user_id null FK, bot_id null FK, time_control_id FK, is_rated, status CHECK IN(active,finished,aborted), result null CHECK IN('1-0','0-1','1/2-1/2'), termination null CHECK IN(checkmate,resignation,timeout,stalemate,draw_agreement,insufficient_material,threefold_repetition,fifty_move,abandonment,aborted), initial_fen, current_fen, pgn, white_time_ms, black_time_ms, last_move_at, started_at, ended_at null, version default 0.
  Table CHECKs: (a) human game: bot_id IS NULL AND both players NOT NULL AND white<>black; OR bot game: bot_id NOT NULL AND exactly one of white/black is NULL, and is_rated=0. (b) status='finished' => result, termination, ended_at all NOT NULL; status<>'finished' => result IS NULL.
- moves (WEAK entity): game_id FK CASCADE, ply, san, uci, fen_after, time_spent_ms, classification null CHECK IN(brilliant,great,tricky,book,best,excellent,good,inaccuracy,mistake,miss,blunder), created_at, PK(game_id,ply)
- game_reviews: game_id PK FK CASCADE, white_accuracy, black_accuracy, eval_series TEXT CHECK(json_valid(eval_series)), created_at
- game_challenges: id PK, creator_id FK, target_user_id null FK, time_control_id FK, is_rated, color_preference CHECK IN(white,black,random), rating_min null, rating_max null, status CHECK IN(open,accepted,cancelled,expired), link_token UNIQUE null, game_id null FK, created_at, expires_at
- awards: id PK, code UNIQUE, name, description. user_awards: user_id FK, award_id FK, earned_at, PK(user_id,award_id)
- Triggers: AFTER INSERT ON users -> insert 4 ratings rows + 1 user_preferences row. BEFORE INSERT ON moves -> RAISE(ABORT) if game status <> 'active'.
- Views: v_user_game_stats (wins/draws/losses/total per user per time_class, DERIVED from games incl. bot games, no stored counters); v_leaderboard (RANK() OVER (PARTITION BY category ORDER BY rating DESC), active users only).
- Indexes: games(white_user_id,started_at DESC), games(black_user_id,started_at DESC), games(status), ratings(category,rating DESC), game_challenges(status,time_control_id,is_rated), sessions(user_id).

002_social_puzzles.sql
- friendships: id PK, requester_id FK, addressee_id FK, status CHECK IN(pending,accepted,declined), created_at, CHECK(requester_id<>addressee_id); UNIQUE expression index on (MIN(requester_id,addressee_id), MAX(requester_id,addressee_id))
- notifications: id PK, user_id FK, type, payload TEXT CHECK(json_valid(payload)), is_read default 0, created_at; index(user_id,is_read,created_at DESC)
- messages: id PK, sender_id FK, recipient_id FK, body, read_at null, created_at
- puzzles: id TEXT PK, fen, moves_uci, rating, rating_deviation, popularity, nb_plays, daily_date UNIQUE null; index(rating). themes: id PK, name UNIQUE. puzzle_themes: puzzle_id FK, theme_id FK, PK(both) [N:M]
- puzzle_attempts: id PK, user_id FK, puzzle_id FK, solved, used_hint, time_ms, rating_before, rating_after, attempted_at; index(user_id,attempted_at DESC)
- clubs: id PK, slug UNIQUE, name UNIQUE, description, country_code null, owner_id FK, created_at. club_members: club_id FK, user_id FK, role CHECK IN(owner,admin,member), joined_at, PK(club_id,user_id). club_posts: id PK, club_id FK, author_id FK, body, created_at. Trigger: AFTER INSERT ON clubs -> add owner as club_members role 'owner'.

003_compete_moderation.sql
- tournaments: id PK, title, format CHECK IN(round_robin,arena), time_control_id FK, is_rated, rating_min null, rating_max null, max_players, status CHECK IN(upcoming,in_progress,completed), start_at, created_by FK
- tournament_players: tournament_id FK, user_id FK, score REAL default 0, tie_break REAL default 0, final_rank null, withdrawn default 0, PK(tournament_id,user_id)
- tournament_games (AGGREGATION of the participation relationship): game_id PK FK games, tournament_id, round, white_user_id, black_user_id; composite FKs (tournament_id,white_user_id) and (tournament_id,black_user_id) -> tournament_players
- reports: id PK, reporter_id FK, reported_id FK, game_id null FK, reason CHECK IN(cheating,abuse,spam,other), details, status CHECK IN(queued,reviewed,actioned,dismissed) default queued, reviewed_by null FK, created_at, reviewed_at null

TESTS (server/tests/schema.test.js, temp DB per run): FKs enforced; user insert auto-creates 4 ratings + preferences; games CHECK rejects finished-without-result, a human game with same white/black, a bot game with both colors set; moves insert rejected into finished game; reversed duplicate friendship rejected; club insert adds owner member; tournament_games rejects a player not in tournament_players; v_leaderboard ranks ties equally.

DONE WHEN (show output): `npm run db:reset` works twice in a row; `npm run db:check` prints OK; `npm test` passes. Update docs/PROGRESS.md. Do not start phase 2.