Phase 11 only: rated puzzles + daily puzzle.
Read PROJECT_RULES.md, docs/PROGRESS.md, requirements/02_FEATURES/puzzles.md, and the puzzles/themes/puzzle_themes/puzzle_attempts tables.

DATA (Lichess puzzle database, CC0). I will place the decompressed lichess_db_puzzle.csv OUTSIDE the repo. Columns: PuzzleId,FEN,Moves,Rating,RatingDeviation,Popularity,NbPlays,Themes,GameUrl,OpeningTags. The FEN is the position BEFORE the opponent's move; the first move in Moves is the opponent's setup move that is played automatically, then the solver plays the second move, alternating.
- server/scripts/import-puzzles.js <csvPath> [limit=20000] (npm run puzzles:import): streams the file, imports the first N rows with Popularity>=90 into puzzles, themes, puzzle_themes in batched transactions, idempotent (INSERT OR IGNORE), prints counts. Never commit the CSV.
- server/scripts/assign-daily.js: fills puzzles.daily_date for the next 60 days from puzzles rated 1400-2000.

SERVER
- GET /api/puzzles/next: unattempted puzzle near the user's 'puzzle' rating (+-150, widen if none); returns the id, the FEN already advanced by the first opponent move, side to move; NEVER the solution.
- POST /api/puzzles/:id/move {uci}: server checks against the stored line, returns {correct, done, opponentMove?}. First wrong move = failed attempt. POST /api/puzzles/:id/hint returns only the from-square of the next move and marks used_hint.
- On finish: ONE transaction inserts puzzle_attempts and updates ratings (category 'puzzle', Elo K=24 against the puzzle's rating, version check as in the game finish). A hint-assisted solve counts as half credit; record this in docs/DECISIONS.md. Guests may solve without rating.
- GET /api/puzzles/daily and ?date=; GET /api/puzzles/stats (solved count, success rate, current daily-solve streak in SQL, best/worst theme via GROUP BY on puzzle_themes).
CLIENT
- /puzzles (reuse <GameBoard>; "Your turn" prompt; correct/incorrect feedback; hint button; next puzzle; rating change; streak; theme tags after solving) and /puzzles/daily with previous/next day.

TESTS: right line raises the rating; wrong first move marks failure; solution never appears in any response before completion; importer is idempotent; hint-assisted solve gives half credit.

DONE WHEN: import 20k puzzles, solve several in the browser and watch the puzzle rating move. Update docs/PROGRESS.md. Do not start phase 12.

Note: the real Lichess CSV is not available yet (still downloading). Do NOT wait for it or ask for its path. For the importer test, create a small fixture CSV of about 10 rows in server/tests/fixtures/ with the same columns (use real-looking puzzles and validate the FENs and moves with chess.js). Skip the "import 20k puzzles" step in DONE WHEN; I will run the real import later. Test the puzzle pages with the 9 seeded puzzles and the fixture.