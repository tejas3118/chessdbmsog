Phase 13c only: game review. Reuse src/engine/stockfish.js.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/analysis.md (Game Review part), and the game_reviews/moves tables.

CLIENT
- /game/:id/review (any finished game; the Review buttons in the archive, replay and game-over modal link here). "Start review" analyses every position of the game with the engine (depth about 12) with a progress bar and a Cancel button; cancel/leave stops the engine.
- Compute per position win% = 50 + 50*(2/(1+exp(-0.00368208*cp)) - 1) (mate = +-100). Per move accuracy = 103.1668*exp(-0.04354*(winBefore - winAfter)) - 3.1669 from the mover's point of view, clamped 0..100. Per-player accuracy = average. These are Lichess's open formulas; credit them in the docs.
- Classify every move by win% loss using thresholds you define and document in docs/DECISIONS.md, using labels from the schema (brilliant, great, tricky, book, best, excellent, good, inaccuracy, mistake, miss, blunder). If a label cannot be computed reliably (e.g. brilliant, tricky), leave it unused and say so.
- Show: eval graph over the moves (click to jump), both accuracy %, counts per classification, move list with classification badges, board with arrow for the best move.
- Pure functions in src/utils/review.js (winPercent, moveAccuracy, classify, summarise).
SERVER
- POST /api/games/:id/review {eval_series, white_accuracy, black_accuracy, classifications:[{ply,classification}]}: participants only; validate shape, number ranges and that lengths match the game's moves; in ONE transaction upsert game_reviews and update moves.classification. GET /api/games/:id/review returns the saved review; the page loads it instead of recomputing.
TESTS: client: review.js on hand-made numbers (equal eval = ~100 accuracy, big drop = low accuracy, thresholds); server: rejects non-participants and wrong-length series, upsert is idempotent, moves.classification updated, invalid labels rejected.
VERIFY IN A REAL BROWSER with screenshots: run a review on a finished game, reload the page and see the saved review load instantly. Do not claim it works without this.
Update docs/PROGRESS.md. Show `npm test` for server and client and `npm run build`.