CREATE INDEX idx_games_status_started_id
  ON games(status, started_at DESC, id DESC);

CREATE INDEX idx_rating_history_user_cat
  ON rating_history(user_id, category, id);
