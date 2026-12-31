export function createReviewRepository(db) {
  return {
    findGame(id) {
      const game = db.prepare('SELECT id, status, variant, white_user_id, black_user_id FROM games WHERE id = ?').get(id);
      if (!game) return null;
      const moves = db.prepare('SELECT ply FROM moves WHERE game_id = ? ORDER BY ply').all(id);
      return { ...game, moves };
    },
    findReview(id) {
      const row = db.prepare('SELECT * FROM game_reviews WHERE game_id = ?').get(id);
      if (!row) return null;
      const classifications = db.prepare('SELECT ply, classification FROM moves WHERE game_id = ? ORDER BY ply').all(id);
      return { ...row, eval_series: JSON.parse(row.eval_series), classifications };
    },
    saveReview(id, review) {
      return db.transaction(() => {
        db.prepare(`INSERT INTO game_reviews (game_id, white_accuracy, black_accuracy, eval_series)
          VALUES (?, ?, ?, ?) ON CONFLICT(game_id) DO UPDATE SET
          white_accuracy = excluded.white_accuracy, black_accuracy = excluded.black_accuracy,
          eval_series = excluded.eval_series, created_at = datetime('now')`)
          .run(id, review.white_accuracy, review.black_accuracy, JSON.stringify(review.eval_series));
        const update = db.prepare('UPDATE moves SET classification = ? WHERE game_id = ? AND ply = ?');
        for (const move of review.classifications) update.run(move.classification, id, move.ply);
        return this.findReview(id);
      }).immediate();
    },
  };
}
