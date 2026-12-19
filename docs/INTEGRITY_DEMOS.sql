-- Integrity Constraint Violation Demos (every statement MUST fail)

-- [FAIL: NOT NULL]
INSERT INTO users (username, email, password_hash, display_name)
VALUES (NULL, 'noname@chessdb.local', 'hash', 'No Name');

-- [FAIL: UNIQUE]
INSERT INTO users (username, email, password_hash, display_name)
VALUES ('alice', 'alice_dup@chessdb.local', 'hash', 'Alice Dup');

-- [FAIL: CHECK]
INSERT INTO users (username, email, password_hash, display_name, role)
VALUES ('badrole', 'badrole@chessdb.local', 'hash', 'Bad Role', 'superhero');

-- [FAIL: FK]
INSERT INTO sessions (user_id, token_hash, expires_at)
VALUES (999999, 'missing-user-token', datetime('now', '+1 day'));

-- [FAIL: COMPOSITE FK]
INSERT INTO tournament_games (game_id, tournament_id, round, white_user_id, black_user_id)
VALUES (1, 1, 1, 1, 999999);

-- [FAIL: TRIGGER RAISE]
INSERT INTO moves (game_id, ply, san, uci, fen_after, time_spent_ms)
VALUES (1, 999, 'e4', 'e2e4', 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', 500);
